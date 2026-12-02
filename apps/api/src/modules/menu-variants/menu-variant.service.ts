import type { MenuItemVariantDto } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError } from '../../core/errors/app-error';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import {
  assertAuthorizedMenuBusiness,
  assertBusinessNotArchived,
  formatDecimalFixed,
  minDecimal,
  parseNonNegativeDecimal,
  type ActorBusinessContext,
} from '../menu-categories/menu-shared.utils';
import { MenuVariantRepository } from './menu-variant.repository';
import type { MenuItemVariantRecord } from './menu-variant.types';
import {
  createMenuVariantBodySchema,
  updateMenuVariantBodySchema,
  type CreateMenuVariantInput,
  type UpdateMenuVariantInput,
} from './menu-variant.validation';

export function mapMenuVariantToDto(record: MenuItemVariantRecord): MenuItemVariantDto {
  return {
    id: record.id,
    businessId: record.businessId,
    menuItemId: record.menuItemId,
    name: record.name,
    price: formatDecimalFixed(record.price),
    compareAtPrice: record.compareAtPrice ? formatDecimalFixed(record.compareAtPrice) : null,
    unitLabel: record.unitLabel,
    availabilityStatus: record.availabilityStatus,
    sortOrder: record.sortOrder,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export async function syncParentVariantBasePrice(
  businessId: string,
  menuItemId: string,
  tx: PrismaDbClient,
): Promise<void> {
  const item = await tx.menuItem.findFirst({
    where: { id: menuItemId, businessId },
    select: { id: true, pricingType: true },
  });
  if (!item || item.pricingType !== 'VARIANT_BASED') {
    return;
  }

  const activeVariants = await tx.menuItemVariant.findMany({
    where: {
      businessId,
      menuItemId,
      isActive: true,
    },
    select: { price: true },
  });

  if (activeVariants.length > 0) {
    const derivedMinPrice = minDecimal(activeVariants.map((v) => v.price));
    await tx.menuItem.update({
      where: { id: item.id },
      data: { basePrice: derivedMinPrice },
    });
  }
}

export class MenuVariantService {
  constructor(private readonly repository = new MenuVariantRepository()) {}

  private async assertMenuItemBelongsToBusiness(
    businessId: string,
    menuItemId: string,
    tx: PrismaDbClient,
  ) {
    const item = await tx.menuItem.findFirst({
      where: {
        id: menuItemId,
        businessId,
        archivedAt: null,
      },
      select: {
        id: true,
        businessId: true,
        pricingType: true,
        isActive: true,
      },
    });
    if (!item) {
      throw new NotFoundError('Menu item was not found for this business');
    }
    return item;
  }

  public async listVariants(
    ctx: ActorBusinessContext,
    menuItemId: string,
  ): Promise<MenuItemVariantDto[]> {
    await assertAuthorizedMenuBusiness(ctx);
    await this.assertMenuItemBelongsToBusiness(ctx.businessId, menuItemId, prisma);
    const rows = await this.repository.findManyByItem(ctx.businessId, menuItemId);
    return rows.map(mapMenuVariantToDto);
  }

  public async createVariant(
    ctx: ActorBusinessContext,
    menuItemId: string,
    rawInput: CreateMenuVariantInput,
  ): Promise<MenuItemVariantDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = createMenuVariantBodySchema.parse(rawInput);

    const price = parseNonNegativeDecimal(input.price, 'price');
    const compareAtPrice =
      input.compareAtPrice !== undefined && input.compareAtPrice !== null
        ? parseNonNegativeDecimal(input.compareAtPrice, 'compareAtPrice')
        : null;

    const created = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      await this.assertMenuItemBelongsToBusiness(ctx.businessId, menuItemId, tx);

      const sortOrder =
        input.sortOrder !== undefined
          ? input.sortOrder
          : (await this.repository.findMaxSortOrder(ctx.businessId, menuItemId, tx)) + 1;

      const row = await this.repository.create(
        {
          businessId: ctx.businessId,
          menuItemId,
          name: input.name,
          price,
          compareAtPrice,
          unitLabel: input.unitLabel ?? null,
          availabilityStatus: input.availabilityStatus,
          sortOrder,
          isActive: input.isActive,
        },
        tx,
      );

      await syncParentVariantBasePrice(ctx.businessId, menuItemId, tx);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_VARIANT_CREATED,
          entityType: 'menu_item_variant',
          entityId: row.id,
          metadata: {
            menuItemId,
            after: {
              name: row.name,
              price: formatDecimalFixed(row.price),
              isActive: row.isActive,
              availabilityStatus: row.availabilityStatus,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuVariantToDto(created);
  }

  public async updateVariant(
    ctx: ActorBusinessContext,
    menuItemId: string,
    variantId: string,
    rawInput: UpdateMenuVariantInput,
  ): Promise<MenuItemVariantDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = updateMenuVariantBodySchema.parse(rawInput);

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const item = await this.assertMenuItemBelongsToBusiness(ctx.businessId, menuItemId, tx);
      const existing = await this.repository.findByIdForItem(
        ctx.businessId,
        menuItemId,
        variantId,
        tx,
      );
      if (!existing) {
        throw new NotFoundError('Product variant was not found');
      }

      if (
        input.isActive === false &&
        existing.isActive &&
        item.isActive &&
        item.pricingType === 'VARIANT_BASED'
      ) {
        const remainingActive = await tx.menuItemVariant.count({
          where: {
            businessId: ctx.businessId,
            menuItemId,
            isActive: true,
            NOT: { id: existing.id },
          },
        });
        if (remainingActive < 1) {
          throw new ConflictError(
            'Cannot deactivate the last active variant of an active variant-based product',
          );
        }
      }

      const nextPrice =
        input.price !== undefined ? parseNonNegativeDecimal(input.price, 'price') : undefined;
      const nextCompare =
        input.compareAtPrice === undefined
          ? undefined
          : input.compareAtPrice === null
            ? null
            : parseNonNegativeDecimal(input.compareAtPrice, 'compareAtPrice');

      const row = await this.repository.update(
        existing.id,
        {
          name: input.name,
          price: nextPrice,
          compareAtPrice: nextCompare,
          unitLabel: input.unitLabel,
          availabilityStatus: input.availabilityStatus,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        },
        tx,
      );

      await syncParentVariantBasePrice(ctx.businessId, menuItemId, tx);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_VARIANT_UPDATED,
          entityType: 'menu_item_variant',
          entityId: row.id,
          metadata: {
            menuItemId,
            before: {
              name: existing.name,
              price: formatDecimalFixed(existing.price),
              isActive: existing.isActive,
              availabilityStatus: existing.availabilityStatus,
            },
            after: {
              name: row.name,
              price: formatDecimalFixed(row.price),
              isActive: row.isActive,
              availabilityStatus: row.availabilityStatus,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuVariantToDto(updated);
  }

  public async updateVariantPrice(
    ctx: ActorBusinessContext,
    menuItemId: string,
    variantId: string,
    price: string | number,
  ): Promise<MenuItemVariantDto> {
    return this.updateVariant(ctx, menuItemId, variantId, {
      price: typeof price === 'number' ? String(price) : price,
    });
  }

  public async removeVariant(
    ctx: ActorBusinessContext,
    menuItemId: string,
    variantId: string,
  ): Promise<void> {
    await assertAuthorizedMenuBusiness(ctx);

    await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const item = await this.assertMenuItemBelongsToBusiness(ctx.businessId, menuItemId, tx);
      const existing = await this.repository.findByIdForItem(
        ctx.businessId,
        menuItemId,
        variantId,
        tx,
      );
      if (!existing) {
        throw new NotFoundError('Product variant was not found');
      }

      if (item.isActive && item.pricingType === 'VARIANT_BASED' && existing.isActive) {
        const remainingActive = await tx.menuItemVariant.count({
          where: {
            businessId: ctx.businessId,
            menuItemId,
            isActive: true,
            NOT: { id: existing.id },
          },
        });
        if (remainingActive < 1) {
          throw new ConflictError(
            'Cannot remove the last active variant from an active variant-based product. Convert it to FIXED pricing or disable it first.',
          );
        }
      }

      await this.repository.delete(existing.id, tx);
      await syncParentVariantBasePrice(ctx.businessId, menuItemId, tx);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_VARIANT_REMOVED,
          entityType: 'menu_item_variant',
          entityId: existing.id,
          metadata: {
            menuItemId,
            before: {
              name: existing.name,
              price: formatDecimalFixed(existing.price),
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );
    });
  }
}
