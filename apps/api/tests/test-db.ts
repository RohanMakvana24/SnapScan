import { prisma } from '../src/core/database/prisma';
import { seedBusinessCategories } from '../prisma/seed-categories';

export function assertIsolatedTestDatabase(): void {
  const dbUrl = process.env.DATABASE_URL ?? '';
  const parsed = new URL(dbUrl);
  if (!parsed.pathname.endsWith('_test')) {
    throw new Error(
      `Refusing to clean database "${parsed.pathname}": integration tests must target an isolated *_test database.`,
    );
  }
}

export async function resetTestDatabase(): Promise<void> {
  assertIsolatedTestDatabase();

  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.passwordResetToken.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.userSession.deleteMany(),
    prisma.businessMember.deleteMany(),
    prisma.menuItemVariant.deleteMany(),
    prisma.menuItem.deleteMany(),
    prisma.menuCategory.deleteMany(),
    prisma.socialLink.deleteMany(),
    prisma.menuSettings.deleteMany(),
    prisma.businessHour.deleteMany(),
    prisma.businessBranding.deleteMany(),
    prisma.businessAddress.deleteMany(),
    prisma.mediaAsset.deleteMany(),
    prisma.business.deleteMany(),
    prisma.businessCategory.deleteMany(),
    prisma.user.deleteMany(),
  ]);

  await seedBusinessCategories(prisma);
}
