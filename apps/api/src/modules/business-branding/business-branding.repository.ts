import type { AppearanceMode } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';
import { MEDIA_ASSET_SELECT } from '../media/media.repository';

export const BUSINESS_BRANDING_SELECT = {
  id: true,
  businessId: true,
  logoAssetId: true,
  coverAssetId: true,
  primaryColor: true,
  secondaryColor: true,
  accentColor: true,
  appearanceMode: true,
  logoAsset: {
    select: MEDIA_ASSET_SELECT,
  },
  coverAsset: {
    select: MEDIA_ASSET_SELECT,
  },
} as const;

export interface UpsertBusinessBrandingData {
  logoAssetId: string | null;
  coverAssetId: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  appearanceMode: AppearanceMode;
}

export class BusinessBrandingRepository {
  public async findByBusinessId(businessId: string, db: PrismaDbClient = prisma) {
    return db.businessBranding.findUnique({
      where: { businessId },
      select: BUSINESS_BRANDING_SELECT,
    });
  }

  public async upsertForBusiness(
    businessId: string,
    data: UpsertBusinessBrandingData,
    db: PrismaDbClient = prisma,
  ) {
    return db.businessBranding.upsert({
      where: { businessId },
      create: {
        businessId,
        logoAssetId: data.logoAssetId,
        coverAssetId: data.coverAssetId,
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        accentColor: data.accentColor,
        appearanceMode: data.appearanceMode,
      },
      update: {
        logoAssetId: data.logoAssetId,
        coverAssetId: data.coverAssetId,
        primaryColor: data.primaryColor,
        secondaryColor: data.secondaryColor,
        accentColor: data.accentColor,
        appearanceMode: data.appearanceMode,
      },
      select: BUSINESS_BRANDING_SELECT,
    });
  }
}
