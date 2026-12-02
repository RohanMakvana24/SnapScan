import type { SocialPlatform } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const SOCIAL_LINK_SELECT = {
  id: true,
  businessId: true,
  platform: true,
  label: true,
  url: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class SocialLinkRepository {
  public async findManyByBusiness(
    businessId: string,
    options: { activeOnly?: boolean } = {},
    db: PrismaDbClient = prisma,
  ) {
    return db.socialLink.findMany({
      where: {
        businessId,
        ...(options.activeOnly ? { isActive: true } : {}),
      },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      select: SOCIAL_LINK_SELECT,
    });
  }

  public async findByIdForBusiness(
    businessId: string,
    linkId: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.socialLink.findFirst({
      where: {
        id: linkId,
        businessId,
      },
      select: SOCIAL_LINK_SELECT,
    });
  }

  public async findMaxSortOrder(businessId: string, db: PrismaDbClient = prisma): Promise<number> {
    const agg = await db.socialLink.aggregate({
      where: { businessId },
      _max: { sortOrder: true },
    });
    return agg._max.sortOrder ?? -1;
  }

  public async create(
    data: {
      businessId: string;
      platform: SocialPlatform;
      label: string;
      url: string;
      sortOrder: number;
      isActive: boolean;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.socialLink.create({
      data,
      select: SOCIAL_LINK_SELECT,
    });
  }

  public async update(
    linkId: string,
    data: {
      platform?: SocialPlatform;
      label?: string;
      url?: string;
      sortOrder?: number;
      isActive?: boolean;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.socialLink.update({
      where: { id: linkId },
      data,
      select: SOCIAL_LINK_SELECT,
    });
  }

  public async delete(linkId: string, db: PrismaDbClient = prisma) {
    return db.socialLink.delete({
      where: { id: linkId },
      select: SOCIAL_LINK_SELECT,
    });
  }
}
