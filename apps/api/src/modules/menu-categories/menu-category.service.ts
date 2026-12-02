import { slugifyMenuName, type MenuCategoryDto } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/app-error';
import { resolveStorageUrl } from '../../integrations/storage/storage.service';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { MediaService } from '../media/media.service';
import { mapMediaAssetToDto } from '../media/media.types';
import { MenuCategoryRepository } from './menu-category.repository';
import type { MenuCategoryRecord } from './menu-category.types';
import {
  categorySlugSchema,
  createMenuCategoryBodySchema,
  updateMenuCategoryBodySchema,
  type CreateMenuCategoryInput,
  type UpdateMenuCategoryInput,
} from './menu-category.validation';
import {
  assertAuthorizedMenuBusiness,
  assertBusinessNotArchived,
  type ActorBusinessContext,
} from './menu-shared.utils';

export function mapMenuCategoryToDto(record: MenuCategoryRecord): MenuCategoryDto {
  const imageAsset = record.imageAsset
    ? mapMediaAssetToDto(record.imageAsset, resolveStorageUrl)
    : null;
  return {
    id: record.id,
    businessId: record.businessId,
    name: record.name,
    slug: record.slug,
    description: record.description,
    imageAssetId: record.imageAssetId,
    imageUrl: imageAsset?.url ?? null,
    imageAsset,
    sortOrder: record.sortOrder,
    isActive: record.isActive,
    itemCount: record._count.items,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    archivedAt: record.archivedAt ? record.archivedAt.toISOString() : null,
  };
}

export class MenuCategoryService {
  constructor(
    private readonly repository = new MenuCategoryRepository(),
    private readonly mediaService = new MediaService(),
  ) {}

  public async listCategories(
    ctx: ActorBusinessContext,
    options: { includeArchived?: boolean; activeOnly?: boolean } = {},
  ): Promise<MenuCategoryDto[]> {
    await assertAuthorizedMenuBusiness(ctx);
    const rows = await this.repository.findManyByBusiness(ctx.businessId, options);
    return rows.map(mapMenuCategoryToDto);
  }

  public async getCategoryById(
    ctx: ActorBusinessContext,
    categoryId: string,
  ): Promise<MenuCategoryDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const category = await this.repository.findByIdForBusiness(ctx.businessId, categoryId);
    if (!category) {
      throw new NotFoundError('Menu category was not found');
    }
    return mapMenuCategoryToDto(category);
  }

  public async createCategory(
    ctx: ActorBusinessContext,
    rawInput: CreateMenuCategoryInput,
  ): Promise<MenuCategoryDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = createMenuCategoryBodySchema.parse(rawInput);

    const candidateSlug = input.slug ?? slugifyMenuName(input.name);
    const validatedSlug = categorySlugSchema.parse(candidateSlug || `category-${Date.now()}`);

    const created = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const collision = await this.repository.findSlugCollision(
        ctx.businessId,
        validatedSlug,
        undefined,
        tx,
      );
      if (collision) {
        throw new ConflictError(
          `A menu category with slug "${validatedSlug}" already exists for this business`,
        );
      }

      if (input.imageAssetId) {
        await this.mediaService.attachAssetToBusiness(
          {
            assetId: input.imageAssetId,
            businessId: ctx.businessId,
            expectedPurpose: 'MENU_CATEGORY_IMAGE',
          },
          tx,
        );
      }

      const sortOrder =
        input.sortOrder !== undefined
          ? input.sortOrder
          : (await this.repository.findMaxSortOrder(ctx.businessId, tx)) + 1;

      const row = await this.repository.create(
        {
          businessId: ctx.businessId,
          name: input.name,
          slug: validatedSlug,
          description: input.description ?? null,
          imageAssetId: input.imageAssetId ?? null,
          sortOrder,
          isActive: input.isActive,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_CATEGORY_CREATED,
          entityType: 'menu_category',
          entityId: row.id,
          metadata: {
            after: {
              name: row.name,
              slug: row.slug,
              isActive: row.isActive,
              sortOrder: row.sortOrder,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuCategoryToDto(created);
  }

  public async updateCategory(
    ctx: ActorBusinessContext,
    categoryId: string,
    rawInput: UpdateMenuCategoryInput,
  ): Promise<MenuCategoryDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = updateMenuCategoryBodySchema.parse(rawInput);

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const existing = await this.repository.findByIdForBusiness(ctx.businessId, categoryId, tx);
      if (!existing || existing.archivedAt !== null) {
        throw new NotFoundError('Menu category was not found');
      }

      let nextSlug = existing.slug;
      if (input.slug && input.slug !== existing.slug) {
        const collision = await this.repository.findSlugCollision(
          ctx.businessId,
          input.slug,
          existing.id,
          tx,
        );
        if (collision) {
          throw new ConflictError(`Menu category slug "${input.slug}" is already in use`);
        }
        nextSlug = input.slug;
      }

      if (input.imageAssetId !== undefined && input.imageAssetId !== null) {
        await this.mediaService.attachAssetToBusiness(
          {
            assetId: input.imageAssetId,
            businessId: ctx.businessId,
            expectedPurpose: 'MENU_CATEGORY_IMAGE',
          },
          tx,
        );
      }

      const row = await this.repository.update(
        existing.id,
        {
          name: input.name,
          slug: input.slug ? nextSlug : undefined,
          description: input.description,
          imageAssetId: input.imageAssetId,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_CATEGORY_UPDATED,
          entityType: 'menu_category',
          entityId: row.id,
          metadata: {
            before: {
              name: existing.name,
              slug: existing.slug,
              isActive: existing.isActive,
              sortOrder: existing.sortOrder,
              imageAssetId: existing.imageAssetId,
            },
            after: {
              name: row.name,
              slug: row.slug,
              isActive: row.isActive,
              sortOrder: row.sortOrder,
              imageAssetId: row.imageAssetId,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuCategoryToDto(updated);
  }

  public async reorderCategories(
    ctx: ActorBusinessContext,
    orderedIds: string[],
  ): Promise<MenuCategoryDto[]> {
    await assertAuthorizedMenuBusiness(ctx);

    const uniqueIds = new Set(orderedIds);
    if (uniqueIds.size !== orderedIds.length) {
      throw new ValidationError('Duplicate category identifiers found in reorder request', [
        { field: 'orderedIds', message: 'Each category ID may appear only once' },
      ]);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const currentCategories = await this.repository.findManyByBusiness(
        ctx.businessId,
        { includeArchived: false },
        tx,
      );

      const currentMap = new Map(currentCategories.map((c) => [c.id, c]));
      if (
        orderedIds.length !== currentCategories.length ||
        orderedIds.some((id) => !currentMap.has(id))
      ) {
        throw new ValidationError(
          'Reorder payload must contain every non-archived category ID of this business',
          [
            {
              field: 'orderedIds',
              message: 'Category set does not match active business categories',
            },
          ],
        );
      }

      for (let i = 0; i < orderedIds.length; i += 1) {
        const id = orderedIds[i]!;
        await tx.menuCategory.update({
          where: { id },
          data: { sortOrder: i },
        });
      }

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.MENU_CATEGORY_REORDERED,
          entityType: 'menu_category',
          metadata: {
            before: currentCategories.map((c) => ({ id: c.id, sortOrder: c.sortOrder })),
            after: orderedIds.map((id, idx) => ({ id, sortOrder: idx })),
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return this.repository.findManyByBusiness(ctx.businessId, { includeArchived: false }, tx);
    });

    return updated.map(mapMenuCategoryToDto);
  }

  public async archiveCategory(
    ctx: ActorBusinessContext,
    categoryId: string,
    options: { moveItemsToCategoryId?: string } = {},
  ): Promise<MenuCategoryDto> {
    await assertAuthorizedMenuBusiness(ctx);

    const archived = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);

      const existing = await this.repository.findByIdForBusiness(ctx.businessId, categoryId, tx);
      if (!existing || existing.archivedAt !== null) {
        throw new NotFoundError('Menu category was not found');
      }

      const activeItemCount = await tx.menuItem.count({
        where: {
          businessId: ctx.businessId,
          categoryId: existing.id,
          archivedAt: null,
        },
      });

      if (activeItemCount > 0) {
        if (!options.moveItemsToCategoryId) {
          throw new ConflictError(
            `Cannot archive category containing ${activeItemCount} non-archived item(s). Move or archive those items first.`,
          );
        }

        if (options.moveItemsToCategoryId === existing.id) {
          throw new ValidationError(
            'Target category must be different from the archived category',
            [
              {
                field: 'moveItemsToCategoryId',
                message: 'Choose a different destination category',
              },
            ],
          );
        }

        const targetCategory = await this.repository.findByIdForBusiness(
          ctx.businessId,
          options.moveItemsToCategoryId,
          tx,
        );
        if (!targetCategory || targetCategory.archivedAt !== null) {
          throw new NotFoundError('Destination menu category was not found');
        }

        await tx.menuItem.updateMany({
          where: {
            businessId: ctx.businessId,
            categoryId: existing.id,
            archivedAt: null,
          },
          data: {
            categoryId: targetCategory.id,
          },
        });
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
          action: AUDIT_ACTIONS.MENU_CATEGORY_ARCHIVED,
          entityType: 'menu_category',
          entityId: row.id,
          metadata: {
            before: { name: existing.name, isActive: existing.isActive },
            after: {
              archivedAt: now.toISOString(),
              movedItemsTo: options.moveItemsToCategoryId ?? null,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapMenuCategoryToDto(archived);
  }

  public async assertCategoryBelongsToBusiness(
    businessId: string,
    categoryId: string,
    db: PrismaDbClient = prisma,
  ) {
    const category = await this.repository.findByIdForBusiness(businessId, categoryId, db);
    if (!category || category.archivedAt !== null) {
      throw new NotFoundError('Selected menu category was not found for this business');
    }
    return category;
  }
}
