import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';
import { MEDIA_ASSET_SELECT } from '../media/media.repository';

export const MENU_CATEGORY_SELECT = {
  id: true,
  businessId: true,
  name: true,
  slug: true,
  description: true,
  imageAssetId: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  archivedAt: true,
  imageAsset: {
    select: MEDIA_ASSET_SELECT,
  },
  _count: {
    select: {
      items: {
        where: { archivedAt: null },
      },
    },
  },
} as const;

export class MenuCategoryRepository {
  public async findManyByBusiness(
    businessId: string,
    options: { includeArchived?: boolean; activeOnly?: boolean } = {},
    db: PrismaDbClient = prisma,
  ) {
    return db.menuCategory.findMany({
      where: {
        businessId,
        ...(options.includeArchived ? {} : { archivedAt: null }),
        ...(options.activeOnly ? { isActive: true } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: MENU_CATEGORY_SELECT,
    });
  }

  public async findByIdForBusiness(
    businessId: string,
    categoryId: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.menuCategory.findFirst({
      where: {
        id: categoryId,
        businessId,
      },
      select: MENU_CATEGORY_SELECT,
    });
  }

  public async findSlugCollision(
    businessId: string,
    slug: string,
    excludeCategoryId?: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.menuCategory.findFirst({
      where: {
        businessId,
        slug,
        ...(excludeCategoryId ? { NOT: { id: excludeCategoryId } } : {}),
      },
      select: { id: true, slug: true },
    });
  }

  public async findMaxSortOrder(businessId: string, db: PrismaDbClient = prisma): Promise<number> {
    const agg = await db.menuCategory.aggregate({
      where: { businessId, archivedAt: null },
      _max: { sortOrder: true },
    });
    return agg._max.sortOrder ?? -1;
  }

  public async create(
    data: {
      businessId: string;
      name: string;
      slug: string;
      description: string | null;
      imageAssetId: string | null;
      sortOrder: number;
      isActive: boolean;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuCategory.create({
      data,
      select: MENU_CATEGORY_SELECT,
    });
  }

  public async update(
    categoryId: string,
    data: {
      name?: string;
      slug?: string;
      description?: string | null;
      imageAssetId?: string | null;
      sortOrder?: number;
      isActive?: boolean;
      archivedAt?: Date | null;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuCategory.update({
      where: { id: categoryId },
      data,
      select: MENU_CATEGORY_SELECT,
    });
  }
}
