import type { DefaultMenuView } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const MENU_SETTINGS_SELECT = {
  id: true,
  businessId: true,
  showProductImages: true,
  showDescriptions: true,
  showDietaryIndicators: true,
  showUnavailableItems: true,
  showFeaturedItems: true,
  showSocialLinks: true,
  defaultMenuView: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class MenuSettingsRepository {
  public async findByBusinessId(businessId: string, db: PrismaDbClient = prisma) {
    return db.menuSettings.findUnique({
      where: { businessId },
      select: MENU_SETTINGS_SELECT,
    });
  }

  public async upsertForBusiness(
    businessId: string,
    data: {
      showProductImages: boolean;
      showDescriptions: boolean;
      showDietaryIndicators: boolean;
      showUnavailableItems: boolean;
      showFeaturedItems: boolean;
      showSocialLinks: boolean;
      defaultMenuView: DefaultMenuView;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.menuSettings.upsert({
      where: { businessId },
      create: {
        businessId,
        ...data,
      },
      update: data,
      select: MENU_SETTINGS_SELECT,
    });
  }
}
