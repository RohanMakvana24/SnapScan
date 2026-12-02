import { Prisma } from '@prisma/client';
import type { AvailabilityStatus, DietaryType, PricingType } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';
import { MEDIA_ASSET_SELECT } from '../media/media.repository';
import { MENU_VARIANT_SELECT } from '../menu-variants/menu-variant.repository';
import type { ListMenuItemsQuery } from './menu-item.validation';

export const MENU_ITEM_SELECT = Prisma.validator<Prisma.MenuItemSelect>()({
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
  category: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  imageAsset: {
    select: MEDIA_ASSET_SELECT,
  },
  variants: {
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    select: MENU_VARIANT_SELECT,
  },
});

export class MenuItemRepository {
  public async findManyPaginated(
    businessId: string,
    query: ListMenuItemsQuery,
    options: { ownerReadOnly?: boolean } = {},
    db: PrismaDbClient = prisma,
  ) {
    const where: Prisma.MenuItemWhereInput = {
      businessId,
      ...(query.includeArchived && !options.ownerReadOnly ? {} : { archivedAt: null }),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.availabilityStatus !== 'ALL'
        ? { availabilityStatus: query.availabilityStatus }
        : {}),
      ...(query.dietaryType !== 'ALL' ? { dietaryType: query.dietaryType } : {}),
      ...(query.isFeatured !== 'ALL' ? { isFeatured: query.isFeatured === 'true' } : {}),
      ...(query.isActive !== 'ALL' ? { isActive: query.isActive === 'true' } : {}),
      ...(query.search
        ? {
            OR: [{ name: { contains: query.search } }, { description: { contains: query.search } }],
          }
        : {}),
    };

    const summaryBaseWhere: Prisma.MenuItemWhereInput = {
      businessId,
      archivedAt: null,
    };

    const orderBy: Prisma.MenuItemOrderByWithRelationInput[] =
      query.sortBy === 'sortOrder'
        ? [{ sortOrder: query.sortOrder }, { createdAt: 'asc' }]
        : [{ [query.sortBy]: query.sortOrder }, { sortOrder: 'asc' }];

    const [total, items, summaryTotal, available, outOfStock, temporarilyUnavailable, featured] =
      await Promise.all([
        db.menuItem.count({ where }),
        db.menuItem.findMany({
          where,
          orderBy,
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          select: MENU_ITEM_SELECT,
        }),
        db.menuItem.count({ where: summaryBaseWhere }),
        db.menuItem.count({
          where: { ...summaryBaseWhere, availabilityStatus: 'AVAILABLE' },
        }),
        db.menuItem.count({
          where: { ...summaryBaseWhere, availabilityStatus: 'OUT_OF_STOCK' },
        }),
        db.menuItem.count({
          where: { ...summaryBaseWhere, availabilityStatus: 'TEMPORARILY_UNAVAILABLE' },
        }),
        db.menuItem.count({
          where: { ...summaryBaseWhere, isFeatured: true },
        }),
      ]);

    return {
      total,
      items,
      summary: {
        total: summaryTotal,
        available,
        outOfStock,
        temporarilyUnavailable,
        featured,
      },
    };
  }

  public async findByIdForBusiness(
    businessId: string,
    itemId: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItem.findFirst({
      where: {
        id: itemId,
        businessId,
      },
      select: MENU_ITEM_SELECT,
    });
  }

  public async findAllNonArchivedForBusiness(businessId: string, db: PrismaDbClient = prisma) {
    return db.menuItem.findMany({
      where: {
        businessId,
        archivedAt: null,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: MENU_ITEM_SELECT,
    });
  }

  public async findSlugCollision(
    businessId: string,
    slug: string,
    excludeItemId?: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItem.findFirst({
      where: {
        businessId,
        slug,
        ...(excludeItemId ? { NOT: { id: excludeItemId } } : {}),
      },
      select: { id: true, slug: true },
    });
  }

  public async findMaxSortOrderInCategory(
    businessId: string,
    categoryId: string,
    db: PrismaDbClient = prisma,
  ): Promise<number> {
    const agg = await db.menuItem.aggregate({
      where: { businessId, categoryId, archivedAt: null },
      _max: { sortOrder: true },
    });
    return agg._max.sortOrder ?? -1;
  }

  public async create(
    data: {
      businessId: string;
      categoryId: string;
      name: string;
      slug: string;
      description: string | null;
      basePrice: Prisma.Decimal;
      compareAtPrice: Prisma.Decimal | null;
      imageAssetId: string | null;
      dietaryType: DietaryType;
      pricingType: PricingType;
      unitLabel: string | null;
      availabilityStatus: AvailabilityStatus;
      isFeatured: boolean;
      isActive: boolean;
      sortOrder: number;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItem.create({
      data,
      select: MENU_ITEM_SELECT,
    });
  }

  public async update(
    itemId: string,
    data: {
      categoryId?: string;
      name?: string;
      slug?: string;
      description?: string | null;
      basePrice?: Prisma.Decimal;
      compareAtPrice?: Prisma.Decimal | null;
      imageAssetId?: string | null;
      dietaryType?: DietaryType;
      pricingType?: PricingType;
      unitLabel?: string | null;
      availabilityStatus?: AvailabilityStatus;
      isFeatured?: boolean;
      isActive?: boolean;
      sortOrder?: number;
      archivedAt?: Date | null;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItem.update({
      where: { id: itemId },
      data,
      select: MENU_ITEM_SELECT,
    });
  }
}
