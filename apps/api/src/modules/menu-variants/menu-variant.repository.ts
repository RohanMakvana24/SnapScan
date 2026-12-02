import type { Prisma } from '@prisma/client';
import type { AvailabilityStatus } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const MENU_VARIANT_SELECT = {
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
} as const;

export class MenuVariantRepository {
  public async findManyByItem(businessId: string, menuItemId: string, db: PrismaDbClient = prisma) {
    return db.menuItemVariant.findMany({
      where: {
        businessId,
        menuItemId,
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: MENU_VARIANT_SELECT,
    });
  }

  public async findByIdForItem(
    businessId: string,
    menuItemId: string,
    variantId: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItemVariant.findFirst({
      where: {
        id: variantId,
        businessId,
        menuItemId,
      },
      select: MENU_VARIANT_SELECT,
    });
  }

  public async findMaxSortOrder(
    businessId: string,
    menuItemId: string,
    db: PrismaDbClient = prisma,
  ): Promise<number> {
    const agg = await db.menuItemVariant.aggregate({
      where: { businessId, menuItemId },
      _max: { sortOrder: true },
    });
    return agg._max.sortOrder ?? -1;
  }

  public async create(
    data: {
      businessId: string;
      menuItemId: string;
      name: string;
      price: Prisma.Decimal;
      compareAtPrice: Prisma.Decimal | null;
      unitLabel: string | null;
      availabilityStatus: AvailabilityStatus;
      sortOrder: number;
      isActive: boolean;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItemVariant.create({
      data,
      select: MENU_VARIANT_SELECT,
    });
  }

  public async update(
    variantId: string,
    data: {
      name?: string;
      price?: Prisma.Decimal;
      compareAtPrice?: Prisma.Decimal | null;
      unitLabel?: string | null;
      availabilityStatus?: AvailabilityStatus;
      sortOrder?: number;
      isActive?: boolean;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuItemVariant.update({
      where: { id: variantId },
      data,
      select: MENU_VARIANT_SELECT,
    });
  }

  public async delete(variantId: string, db: PrismaDbClient = prisma) {
    return db.menuItemVariant.delete({
      where: { id: variantId },
      select: MENU_VARIANT_SELECT,
    });
  }
}
