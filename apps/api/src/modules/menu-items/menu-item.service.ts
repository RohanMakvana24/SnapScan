import { Prisma } from '@prisma/client';
import {
  slugifyMenuName,
  type AvailabilityStatus,
  type MenuItemDto,
  type PaginatedMenuItemsResponseData,
} from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/app-error';
import { resolveStorageUrl } from '../../integrations/storage/storage.service';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { MediaService } from '../media/media.service';
import { mapMediaAssetToDto } from '../media/media.types';
import { MenuCategoryService } from '../menu-categories/menu-category.service';
import {
  assertAuthorizedMenuBusiness,
  assertBusinessNotArchived,
  formatDecimalFixed,
  MAX_MONEY_AMOUNT,
  minDecimal,
  parseNonNegativeDecimal,
  type ActorBusinessContext,
} from '../menu-categories/menu-shared.utils';
import { mapMenuVariantToDto } from '../menu-variants/menu-variant.service';
import { MenuItemRepository } from './menu-item.repository';
import type { MenuItemRecord } from './menu-item.types';
import {
  bulkUpdateMenuItemsBodySchema,
  createMenuItemBodySchema,
  itemSlugSchema,
  updateMenuItemAvailabilityBodySchema,
  updateMenuItemBodySchema,
  updateMenuItemStatusBodySchema,
  type BulkUpdateMenuItemsInput,
  type CreateMenuItemInput,
  type ListMenuItemsQuery,
  type UpdateMenuItemInput,
} from './menu-item.validation';

export function mapMenuItemToDto(record: MenuItemRecord): MenuItemDto {
  const imageAsset = record.imageAsset
    ? mapMediaAssetToDto(record.imageAsset, resolveStorageUrl)
    : null;
  const activeVariants = record.variants.filter((v) => v.isActive);
  const startingDecimal =
    record.pricingType === 'VARIANT_BASED' && activeVariants.length > 0
      ? minDecimal(activeVariants.map((v) => v.price))
      : record.basePrice;

  return {
    id: record.id,
    businessId: record.businessId,
    categoryId: record.categoryId,
    categoryName: record.category.name,
    name: record.name,
    slug: record.slug,
    description: record.description,
    basePrice: formatDecimalFixed(record.basePrice),
    startingPrice: formatDecimalFixed(startingDecimal),
    compareAtPrice: record.compareAtPrice ? formatDecimalFixed(record.compareAtPrice) : null,
    imageAssetId: record.imageAssetId,
    imageUrl: imageAsset?.url ?? null,
    imageAsset,
    dietaryType: record.dietaryType,
    pricingType: record.pricingType,
    unitLabel: record.unitLabel,
    availabilityStatus: record.availabilityStatus,
    isFeatured: record.isFeatured,
    isActive: record.isActive,
    sortOrder: record.sortOrder,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    archivedAt: record.archivedAt ? record.archivedAt.toISOString() : null,
    variants: record.variants.map(mapMenuVariantToDto),
  };
}

export class MenuItemService {
  constructor(
    private readonly repository = new MenuItemRepository(),
    private readonly categoryService = new MenuCategoryService(),
    private readonly mediaService = new MediaService(),
  ) {}

  private async resolveUniqueItemSlug(
    businessId: string,
    rawSlug: string,
    tx: PrismaDbClient,
  ): Promise<string> {
    const cleanBase = slugifyMenuName(rawSlug) || `item-${Date.now()}`;
    const candidate = itemSlugSchema.parse(cleanBase.slice(0, 150));

    if (!(await this.repository.findSlugCollision(businessId, candidate, undefined, tx))) {
      return candidate;
    }

    for (let suffix = 2; suffix <= 100; suffix += 1) {
      const next = `${candidate.slice(0, 145)}-${suffix}`;
      if (!(await this.repository.findSlugCollision(businessId, next, undefined, tx))) {
        return next;
      }
    }

    throw new ConflictError(`Unable to allocate unique slug for "${candidate}"`);
  }

  public async listItems(
    ctx: ActorBusinessContext,
    query: ListMenuItemsQuery,
    options: { ownerReadOnly?: boolean } = {},
  ): Promise<PaginatedMenuItemsResponseData> {
    await assertAuthorizedMenuBusiness(ctx);
    const result = await this.repository.findManyPaginated(ctx.businessId, query, options);

    return {
      items: result.items.map(mapMenuItemToDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / query.limit)),
      },
      summary: result.summary,
    };
  }

  public async getItemById(ctx: ActorBusinessContext, itemId: string): Promise<MenuItemDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const item = await this.repository.findByIdForBusiness(ctx.businessId, itemId);
    if (!item || (ctx.actorRole === 'BUSINESS_OWNER' && item.archivedAt !== null)) {
      throw new NotFoundError('Menu item was not found');
    }
    return mapMenuItemToDto(item);
  }

  public async createMenuItem(
    ctx: ActorBusinessContext,
    rawInput: CreateMenuItemInput,
  ): Promise<MenuItemDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = createMenuItemBodySchema.parse(rawInput);

    const parsedBasePrice = parseNonNegativeDecimal(input.basePrice, 'basePrice');
    const parsedCompareAt =
      input.compareAtPrice !== undefined && input.compareAtPrice !== null
        ? parseNonNegativeDecimal(input.compareAtPrice, 'compareAtPrice')
        : null;

    const preparedVariants = (input.variants ?? []).map((v, idx) => ({
      name: v.name,
      price: parseNonNegativeDecimal(v.price, `variants[${idx}].price`),
      compareAtPrice:
        v.compareAtPrice !== undefined && v.compareAtPrice !== null
          ? parseNonNegativeDecimal(v.compareAtPrice, `variants[${idx}].compareAtPrice`)
          : null,
      unitLabel: v.unitLabel ?? null,
      availabilityStatus: v.availabilityStatus,
      sortOrder: v.sortOrder ?? idx,
      isActive: v.isActive,
    }));

    const effectiveBasePrice =
      input.pricingType === 'VARIANT_BASED'
        ? minDecimal(preparedVariants.filter((v) => v.isActive).map((v) => v.price))
        : parsedBasePrice;

    const created = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      await this.categoryService.assertCategoryBelongsToBusiness(
        ctx.businessId,
        input.categoryId,
        tx,
      );

      let slug: string;
      if (input.slug) {
        if (await this.repository.findSlugCollision(ctx.businessId, input.slug, undefined, tx)) {
          throw new ConflictError(`Menu item slug "${input.slug}" already exists in this business`);
        }
        slug = input.slug;
      } else {
        slug = await this.resolveUniqueItemSlug(ctx.businessId, input.name, tx);
      }

      if (input.imageAssetId) {
        await this.mediaService.attachAssetToBusiness(
          {
            assetId: input.imageAssetId,
            businessId: ctx.businessId,
            expectedPurpose: 'MENU_ITEM_IMAGE',
          },
          tx,
        );
      }

      const sortOrder =
        input.sortOrder !== undefined
          ? input.sortOrder
          : (await this.repository.findMaxSortOrderInCategory(
              ctx.businessId,
              input.categoryId,
              tx,
            )) + 1;

      const createdItem = await this.repository.create(
        {
          businessId: ctx.businessId,
          categoryId: input.categoryId,
          name: input.name,
          slug,
          description: input.description ?? null,
          basePrice: effectiveBasePrice,
          compareAtPrice: parsedCompareAt,
          imageAssetId: input.imageAssetId ?? null,
          dietaryType: input.dietaryType,
          pricingType: input.pricingType,
          unitLabel: input.unitLabel ?? null,
          availabilityStatus: input.availabilityStatus,
          isFeatured: input.isFeatured,
          isActive: input.isActive,
          sortOrder,
        },
        tx,
      );

      if (preparedVariants.length > 0) {
        await tx.menuItemVariant.createMany({
          data: preparedVariants.map((variant) => ({
            businessId: ctx.businessId,
            menuItemId: createdItem.id,
            name: variant.name,
            price: variant.price,
            compareAtPrice: variant.compareAtPrice,
            unitLabel: variant.unitLabel,
            availabilityStatus: variant.availabilityStatus,
            sortOrder: variant.sortOrder,
            isActive: variant.isActive,
          })),
        });
      }

      const hydrated = await this.repository.findByIdForBusiness(
        ctx.businessId,
        createdItem.id,
        tx,
      );
      if (!hydrated) {
        throw new NotFoundError('Created menu item could not be loaded');
      }

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_ITEM_CREATED,
          entityType: 'menu_item',
          entityId: hydrated.id,
          metadata: {
            after: {
              name: hydrated.name,
              categoryId: hydrated.categoryId,
              pricingType: hydrated.pricingType,
              basePrice: formatDecimalFixed(hydrated.basePrice),
              variantCount: hydrated.variants.length,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return hydrated;
    });

    return mapMenuItemToDto(created);
  }

  public async updateMenuItem(
    ctx: ActorBusinessContext,
    itemId: string,
    rawInput: UpdateMenuItemInput,
  ): Promise<MenuItemDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = updateMenuItemBodySchema.parse(rawInput);

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const existing = await this.repository.findByIdForBusiness(ctx.businessId, itemId, tx);
      if (!existing || existing.archivedAt !== null) {
        throw new NotFoundError('Menu item was not found');
      }

      if (input.categoryId && input.categoryId !== existing.categoryId) {
        await this.categoryService.assertCategoryBelongsToBusiness(
          ctx.businessId,
          input.categoryId,
          tx,
        );
      }

      if (input.slug && input.slug !== existing.slug) {
        if (await this.repository.findSlugCollision(ctx.businessId, input.slug, existing.id, tx)) {
          throw new ConflictError(`Menu item slug "${input.slug}" is already in use`);
        }
      }

      if (input.imageAssetId !== undefined && input.imageAssetId !== null) {
        await this.mediaService.attachAssetToBusiness(
          {
            assetId: input.imageAssetId,
            businessId: ctx.businessId,
            expectedPurpose: 'MENU_ITEM_IMAGE',
          },
          tx,
        );
      }

      const nextPricingType = input.pricingType ?? existing.pricingType;
      let nextVariantsToPersist:
        | Array<{
            name: string;
            price: Prisma.Decimal;
            compareAtPrice: Prisma.Decimal | null;
            unitLabel: string | null;
            availabilityStatus: AvailabilityStatus;
            sortOrder: number;
            isActive: boolean;
          }>
        | undefined;

      if (input.variants !== undefined) {
        nextVariantsToPersist = input.variants.map((v, idx) => ({
          name: v.name,
          price: parseNonNegativeDecimal(v.price, `variants[${idx}].price`),
          compareAtPrice:
            v.compareAtPrice !== undefined && v.compareAtPrice !== null
              ? parseNonNegativeDecimal(v.compareAtPrice, `variants[${idx}].compareAtPrice`)
              : null,
          unitLabel: v.unitLabel ?? null,
          availabilityStatus: v.availabilityStatus,
          sortOrder: v.sortOrder ?? idx,
          isActive: v.isActive,
        }));
      }

      const activeVariantCountAfter = nextVariantsToPersist
        ? nextVariantsToPersist.filter((v) => v.isActive).length
        : existing.variants.filter((v) => v.isActive).length;

      const nextIsActive = input.isActive ?? existing.isActive;
      if (nextPricingType === 'VARIANT_BASED' && nextIsActive && activeVariantCountAfter < 1) {
        throw new ValidationError(
          'Variant-based active items require at least one active variant',
          [
            {
              field: 'variants',
              message: 'Add an active variant before saving with variant-based pricing',
            },
          ],
        );
      }

      let nextBasePrice =
        input.basePrice !== undefined
          ? parseNonNegativeDecimal(input.basePrice, 'basePrice')
          : existing.basePrice;

      if (nextVariantsToPersist !== undefined) {
        await tx.menuItemVariant.deleteMany({
          where: { businessId: ctx.businessId, menuItemId: existing.id },
        });
        if (nextVariantsToPersist.length > 0) {
          await tx.menuItemVariant.createMany({
            data: nextVariantsToPersist.map((v) => ({
              businessId: ctx.businessId,
              menuItemId: existing.id,
              name: v.name,
              price: v.price,
              compareAtPrice: v.compareAtPrice,
              unitLabel: v.unitLabel,
              availabilityStatus: v.availabilityStatus,
              sortOrder: v.sortOrder,
              isActive: v.isActive,
            })),
          });
        }
        if (nextPricingType === 'VARIANT_BASED') {
          const activePrices = nextVariantsToPersist.filter((v) => v.isActive).map((v) => v.price);
          if (activePrices.length > 0) {
            nextBasePrice = minDecimal(activePrices);
          }
        }
      } else if (nextPricingType === 'VARIANT_BASED') {
        const activeExistingPrices = existing.variants
          .filter((v) => v.isActive)
          .map((v) => v.price);
        if (activeExistingPrices.length > 0) {
          nextBasePrice = minDecimal(activeExistingPrices);
        }
      }

      const nextCompareAt =
        input.compareAtPrice === undefined
          ? undefined
          : input.compareAtPrice === null
            ? null
            : parseNonNegativeDecimal(input.compareAtPrice, 'compareAtPrice');

      const row = await this.repository.update(
        existing.id,
        {
          categoryId: input.categoryId,
          name: input.name,
          slug: input.slug,
          description: input.description,
          basePrice: nextBasePrice,
          compareAtPrice: nextCompareAt,
          imageAssetId: input.imageAssetId,
          dietaryType: input.dietaryType,
          pricingType: input.pricingType,
          unitLabel: input.unitLabel,
          availabilityStatus: input.availabilityStatus,
          isFeatured: input.isFeatured,
          isActive: input.isActive,
          sortOrder: input.sortOrder,
        },
        tx,
      );

      const priceChanged = !existing.basePrice.equals(row.basePrice);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: priceChanged
            ? AUDIT_ACTIONS.MENU_ITEM_PRICE_UPDATED
            : AUDIT_ACTIONS.MENU_ITEM_UPDATED,
          entityType: 'menu_item',
          entityId: row.id,
          metadata: {
            before: {
              name: existing.name,
              categoryId: existing.categoryId,
              basePrice: formatDecimalFixed(existing.basePrice),
              pricingType: existing.pricingType,
              availabilityStatus: existing.availabilityStatus,
              isActive: existing.isActive,
              isFeatured: existing.isFeatured,
            },
            after: {
              name: row.name,
              categoryId: row.categoryId,
              basePrice: formatDecimalFixed(row.basePrice),
              pricingType: row.pricingType,
              availabilityStatus: row.availabilityStatus,
              isActive: row.isActive,
              isFeatured: row.isFeatured,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuItemToDto(updated);
  }

  public async updateMenuItemPrice(
    ctx: ActorBusinessContext,
    itemId: string,
    input: { basePrice: string | number; compareAtPrice?: string | number | null },
  ): Promise<MenuItemDto> {
    return this.updateMenuItem(ctx, itemId, {
      basePrice: typeof input.basePrice === 'number' ? String(input.basePrice) : input.basePrice,
      ...(input.compareAtPrice !== undefined
        ? {
            compareAtPrice:
              input.compareAtPrice === null
                ? null
                : typeof input.compareAtPrice === 'number'
                  ? String(input.compareAtPrice)
                  : input.compareAtPrice,
          }
        : {}),
    });
  }

  public async updateMenuItemAvailability(
    ctx: ActorBusinessContext,
    itemId: string,
    availabilityStatus: AvailabilityStatus,
  ): Promise<MenuItemDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const parsed = updateMenuItemAvailabilityBodySchema.parse({ availabilityStatus });

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const existing = await this.repository.findByIdForBusiness(ctx.businessId, itemId, tx);
      if (!existing || existing.archivedAt !== null) {
        throw new NotFoundError('Menu item was not found');
      }

      const row = await this.repository.update(
        existing.id,
        { availabilityStatus: parsed.availabilityStatus },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_ITEM_AVAILABILITY_UPDATED,
          entityType: 'menu_item',
          entityId: row.id,
          metadata: {
            before: { availabilityStatus: existing.availabilityStatus },
            after: { availabilityStatus: row.availabilityStatus },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuItemToDto(updated);
  }

  public async updateMenuItemStatus(
    ctx: ActorBusinessContext,
    itemId: string,
    input: { isActive?: boolean; isFeatured?: boolean },
  ): Promise<MenuItemDto> {
    const parsed = updateMenuItemStatusBodySchema.parse(input);
    return this.updateMenuItem(ctx, itemId, parsed);
  }

  public async duplicateMenuItem(ctx: ActorBusinessContext, itemId: string): Promise<MenuItemDto> {
    await assertAuthorizedMenuBusiness(ctx);

    const duplicated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const source = await this.repository.findByIdForBusiness(ctx.businessId, itemId, tx);
      if (!source || source.archivedAt !== null) {
        throw new NotFoundError('Menu item was not found');
      }

      const copyName = `${source.name.slice(0, 145)} (Copy)`;
      const copySlug = await this.resolveUniqueItemSlug(ctx.businessId, `${source.slug}-copy`, tx);
      const maxOrder = await this.repository.findMaxSortOrderInCategory(
        ctx.businessId,
        source.categoryId,
        tx,
      );

      const created = await this.repository.create(
        {
          businessId: ctx.businessId,
          categoryId: source.categoryId,
          name: copyName,
          slug: copySlug,
          description: source.description,
          basePrice: source.basePrice,
          compareAtPrice: source.compareAtPrice,
          imageAssetId: source.imageAssetId,
          dietaryType: source.dietaryType,
          pricingType: source.pricingType,
          unitLabel: source.unitLabel,
          availabilityStatus: source.availabilityStatus,
          isFeatured: source.isFeatured,
          isActive: source.isActive,
          sortOrder: maxOrder + 1,
        },
        tx,
      );

      if (source.variants.length > 0) {
        await tx.menuItemVariant.createMany({
          data: source.variants.map((v) => ({
            businessId: ctx.businessId,
            menuItemId: created.id,
            name: v.name,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            unitLabel: v.unitLabel,
            availabilityStatus: v.availabilityStatus,
            sortOrder: v.sortOrder,
            isActive: v.isActive,
          })),
        });
      }

      const hydrated = await this.repository.findByIdForBusiness(ctx.businessId, created.id, tx);
      if (!hydrated) {
        throw new NotFoundError('Duplicated menu item could not be loaded');
      }

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_ITEM_DUPLICATED,
          entityType: 'menu_item',
          entityId: hydrated.id,
          metadata: {
            sourceItemId: source.id,
            after: { name: hydrated.name, slug: hydrated.slug },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return hydrated;
    });

    return mapMenuItemToDto(duplicated);
  }

  public async reorderMenuItems(
    ctx: ActorBusinessContext,
    input: { categoryId?: string; orderedIds: string[] },
  ): Promise<MenuItemDto[]> {
    await assertAuthorizedMenuBusiness(ctx);

    const uniqueIds = new Set(input.orderedIds);
    if (uniqueIds.size !== input.orderedIds.length) {
      throw new ValidationError('Duplicate product IDs provided for reorder', [
        { field: 'orderedIds', message: 'Each menu item ID may appear once' },
      ]);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const targetItems = await tx.menuItem.findMany({
        where: {
          businessId: ctx.businessId,
          archivedAt: null,
          id: { in: input.orderedIds },
          ...(input.categoryId ? { categoryId: input.categoryId } : {}),
        },
        select: { id: true, sortOrder: true },
      });

      if (targetItems.length !== input.orderedIds.length) {
        throw new ValidationError(
          'One or more items do not belong to the target business or category',
          [
            {
              field: 'orderedIds',
              message: 'All reordered items must match the active tenant scope',
            },
          ],
        );
      }

      for (let idx = 0; idx < input.orderedIds.length; idx += 1) {
        await tx.menuItem.update({
          where: { id: input.orderedIds[idx]! },
          data: { sortOrder: idx },
        });
      }

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_ITEMS_BULK_UPDATED,
          entityType: 'menu_item',
          metadata: {
            operation: 'REORDER',
            categoryId: input.categoryId ?? null,
            orderedIds: input.orderedIds,
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return tx.menuItem.findMany({
        where: { businessId: ctx.businessId, archivedAt: null, id: { in: input.orderedIds } },
        orderBy: [{ sortOrder: 'asc' }],
        select: {
          id: true,
          businessId: true,
          categoryId: true,
          name: true,
          slug: true,
          description: true,
          basePrice: true,
          compareAtPrice: true,
          imageAssetId: true,
          dietaryType: true,
          pricingType: true,
          unitLabel: true,
          availabilityStatus: true,
          isFeatured: true,
          isActive: true,
          sortOrder: true,
          createdAt: true,
          updatedAt: true,
          archivedAt: true,
          category: { select: { id: true, name: true, slug: true } },
          imageAsset: {
            select: {
              id: true,
              businessId: true,
              purpose: true,
              status: true,
              mimeType: true,
              fileSize: true,
              width: true,
              height: true,
              originalFileName: true,
              storageProvider: true,
              storageKey: true,
              createdAt: true,
            },
          },
          variants: {
            orderBy: [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }],
            select: {
              id: true,
              businessId: true,
              menuItemId: true,
              name: true,
              price: true,
              compareAtPrice: true,
              unitLabel: true,
              availabilityStatus: true,
              sortOrder: true,
              isActive: true,
              createdAt: true,
              updatedAt: true,
            },
          },
        },
      });
    });

    return updated.map(mapMenuItemToDto);
  }

  public async bulkUpdatePrices(
    ctx: ActorBusinessContext,
    rawInput: BulkUpdateMenuItemsInput,
  ): Promise<{ updatedCount: number; items: MenuItemDto[] }> {
    return this.bulkUpdateMenuItems(ctx, rawInput);
  }

  public async bulkUpdateMenuItems(
    ctx: ActorBusinessContext,
    rawInput: BulkUpdateMenuItemsInput,
  ): Promise<{ updatedCount: number; items: MenuItemDto[] }> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = bulkUpdateMenuItemsBodySchema.parse(rawInput);
    const uniqueIds = Array.from(new Set(input.itemIds));

    const isPriceAction =
      input.action === 'INCREASE_PRICE_AMOUNT' ||
      input.action === 'DECREASE_PRICE_AMOUNT' ||
      input.action === 'INCREASE_PRICE_PERCENT' ||
      input.action === 'DECREASE_PRICE_PERCENT';

    let adjustmentDecimal: Prisma.Decimal | null = null;
    if (isPriceAction) {
      if (input.amountOrPercent === undefined) {
        throw new ValidationError('Amount or percentage value is required for bulk price updates', [
          { field: 'amountOrPercent', message: 'Enter a positive adjustment value' },
        ]);
      }
      adjustmentDecimal = parseNonNegativeDecimal(input.amountOrPercent, 'amountOrPercent');
      if (adjustmentDecimal.isZero()) {
        throw new ValidationError('Price adjustment must be greater than zero', [
          { field: 'amountOrPercent', message: 'Enter a value greater than 0' },
        ]);
      }
      if (input.action === 'DECREASE_PRICE_PERCENT' && adjustmentDecimal.greaterThan(100)) {
        throw new ValidationError('Percentage decrease cannot exceed 100%', [
          { field: 'amountOrPercent', message: 'Maximum percentage reduction is 100%' },
        ]);
      }
    }

    const updatedItems = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const items = await tx.menuItem.findMany({
        where: {
          businessId: ctx.businessId,
          archivedAt: null,
          id: { in: uniqueIds },
        },
        include: {
          variants: { orderBy: [{ sortOrder: 'asc' }] },
        },
      });

      if (items.length !== uniqueIds.length) {
        throw new NotFoundError('One or more selected menu items were not found in this business');
      }

      if (input.action === 'MOVE_CATEGORY') {
        if (!input.targetCategoryId) {
          throw new ValidationError('Select a destination category', [
            { field: 'targetCategoryId', message: 'Target category is required' },
          ]);
        }
        await this.categoryService.assertCategoryBelongsToBusiness(
          ctx.businessId,
          input.targetCategoryId,
          tx,
        );
        await tx.menuItem.updateMany({
          where: { businessId: ctx.businessId, id: { in: uniqueIds } },
          data: { categoryId: input.targetCategoryId },
        });
      } else if (input.action === 'ENABLE' || input.action === 'DISABLE') {
        const nextActive = input.action === 'ENABLE';
        if (nextActive) {
          const invalidVariantItem = items.find(
            (i) =>
              i.pricingType === 'VARIANT_BASED' && i.variants.filter((v) => v.isActive).length < 1,
          );
          if (invalidVariantItem) {
            throw new ValidationError(
              `Cannot enable "${invalidVariantItem.name}" without an active variant`,
              [{ field: 'itemIds', message: `${invalidVariantItem.name} has no active variants` }],
            );
          }
        }
        await tx.menuItem.updateMany({
          where: { businessId: ctx.businessId, id: { in: uniqueIds } },
          data: { isActive: nextActive },
        });
      } else if (input.action === 'MARK_AVAILABLE' || input.action === 'MARK_OUT_OF_STOCK') {
        await tx.menuItem.updateMany({
          where: { businessId: ctx.businessId, id: { in: uniqueIds } },
          data: {
            availabilityStatus: input.action === 'MARK_AVAILABLE' ? 'AVAILABLE' : 'OUT_OF_STOCK',
          },
        });
      } else if (isPriceAction && adjustmentDecimal) {
        const computeAdjustedPrice = (current: Prisma.Decimal): Prisma.Decimal => {
          let next: Prisma.Decimal;
          if (input.action === 'INCREASE_PRICE_AMOUNT') {
            next = current.plus(adjustmentDecimal!);
          } else if (input.action === 'DECREASE_PRICE_AMOUNT') {
            next = current.minus(adjustmentDecimal!);
          } else if (input.action === 'INCREASE_PRICE_PERCENT') {
            next = current.mul(new Prisma.Decimal(1).plus(adjustmentDecimal!.div(100)));
          } else {
            next = current.mul(new Prisma.Decimal(1).minus(adjustmentDecimal!.div(100)));
          }
          next = next.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
          if (next.isNegative()) {
            throw new ValidationError(
              'Bulk price decrease would produce a negative price for one or more items or variants',
              [{ field: 'amountOrPercent', message: 'Reduction exceeds current item price' }],
            );
          }
          if (next.greaterThan(MAX_MONEY_AMOUNT)) {
            throw new ValidationError('Bulk price increase exceeds maximum permitted amount', [
              {
                field: 'amountOrPercent',
                message: `Resulting price cannot exceed ${MAX_MONEY_AMOUNT.toFixed(2)}`,
              },
            ]);
          }
          return next;
        };

        for (const item of items) {
          if (item.pricingType === 'VARIANT_BASED' && item.variants.length > 0) {
            const nextVariantPrices: Array<{
              id: string;
              price: Prisma.Decimal;
              isActive: boolean;
            }> = [];
            for (const variant of item.variants) {
              const nextVariantPrice = computeAdjustedPrice(variant.price);
              nextVariantPrices.push({
                id: variant.id,
                price: nextVariantPrice,
                isActive: variant.isActive,
              });
            }

            for (const nv of nextVariantPrices) {
              await tx.menuItemVariant.update({
                where: { id: nv.id },
                data: { price: nv.price },
              });
            }

            const activeUpdatedPrices = nextVariantPrices
              .filter((v) => v.isActive)
              .map((v) => v.price);
            const derivedMin =
              activeUpdatedPrices.length > 0
                ? minDecimal(activeUpdatedPrices)
                : computeAdjustedPrice(item.basePrice);

            await tx.menuItem.update({
              where: { id: item.id },
              data: { basePrice: derivedMin },
            });
          } else {
            const nextBase = computeAdjustedPrice(item.basePrice);
            await tx.menuItem.update({
              where: { id: item.id },
              data: { basePrice: nextBase },
            });
          }
        }
      }

      const refreshed = await Promise.all(
        uniqueIds.map((id) => this.repository.findByIdForBusiness(ctx.businessId, id, tx)),
      );
      const validRefreshed = refreshed.filter((r): r is NonNullable<typeof r> => r !== null);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_ITEMS_BULK_UPDATED,
          entityType: 'menu_item',
          metadata: {
            action: input.action,
            itemCount: uniqueIds.length,
            amountOrPercent: adjustmentDecimal ? formatDecimalFixed(adjustmentDecimal) : null,
            before: items.map((i) => ({
              id: i.id,
              basePrice: formatDecimalFixed(i.basePrice),
              isActive: i.isActive,
              availabilityStatus: i.availabilityStatus,
              categoryId: i.categoryId,
            })),
            after: validRefreshed.map((i) => ({
              id: i.id,
              basePrice: formatDecimalFixed(i.basePrice),
              isActive: i.isActive,
              availabilityStatus: i.availabilityStatus,
              categoryId: i.categoryId,
            })),
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return validRefreshed;
    });

    return {
      updatedCount: updatedItems.length,
      items: updatedItems.map(mapMenuItemToDto),
    };
  }

  public async archiveMenuItem(ctx: ActorBusinessContext, itemId: string): Promise<MenuItemDto> {
    await assertAuthorizedMenuBusiness(ctx);

    const archived = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const existing = await this.repository.findByIdForBusiness(ctx.businessId, itemId, tx);
      if (!existing || existing.archivedAt !== null) {
        throw new NotFoundError('Menu item was not found');
      }

      const now = new Date();
      const row = await this.repository.update(
        existing.id,
        {
          archivedAt: now,
          isActive: false,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_ITEM_ARCHIVED,
          entityType: 'menu_item',
          entityId: row.id,
          metadata: {
            before: { name: existing.name, isActive: existing.isActive },
            after: { archivedAt: now.toISOString(), isActive: false },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuItemToDto(archived);
  }
}
