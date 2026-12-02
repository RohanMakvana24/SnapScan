import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const BUSINESS_CATEGORY_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  isActive: true,
  sortOrder: true,
} as const;

export class BusinessCategoryRepository {
  public async listCategories(
    options: { includeInactive?: boolean } = {},
    db: PrismaDbClient = prisma,
  ) {
    return db.businessCategory.findMany({
      where: options.includeInactive ? undefined : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: BUSINESS_CATEGORY_SELECT,
    });
  }

  public async findById(categoryId: string, db: PrismaDbClient = prisma) {
    return db.businessCategory.findUnique({
      where: { id: categoryId },
      select: BUSINESS_CATEGORY_SELECT,
    });
  }
}
