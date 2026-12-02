import type { PrismaClient } from '@prisma/client';
import { DEFAULT_BUSINESS_CATEGORIES } from '@snapscan/shared';

export async function seedBusinessCategories(db: PrismaClient): Promise<number> {
  let count = 0;

  for (const category of DEFAULT_BUSINESS_CATEGORIES) {
    await db.businessCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        sortOrder: category.sortOrder,
        isActive: true,
      },
    });
    count += 1;
  }

  return count;
}
