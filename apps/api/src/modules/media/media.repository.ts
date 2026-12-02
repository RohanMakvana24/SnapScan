import type { MediaPurpose, MediaStatus } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const MEDIA_ASSET_SELECT = {
  id: true,
  businessId: true,
  uploadSessionId: true,
  uploadedBy: true,
  storageProvider: true,
  storageKey: true,
  originalFileName: true,
  mimeType: true,
  fileSize: true,
  width: true,
  height: true,
  purpose: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface CreateMediaAssetInput {
  id: string;
  businessId?: string | null;
  uploadSessionId?: string | null;
  uploadedBy: string;
  purpose: MediaPurpose;
  storageProvider: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  originalFileName: string;
  status: MediaStatus;
}

export class MediaRepository {
  public async create(input: CreateMediaAssetInput, db: PrismaDbClient = prisma) {
    return db.mediaAsset.create({
      data: {
        id: input.id,
        businessId: input.businessId ?? null,
        uploadSessionId: input.uploadSessionId ?? null,
        uploadedBy: input.uploadedBy,
        purpose: input.purpose,
        storageProvider: input.storageProvider,
        storageKey: input.storageKey,
        mimeType: input.mimeType,
        fileSize: input.fileSize,
        width: input.width,
        height: input.height,
        originalFileName: input.originalFileName,
        status: input.status,
      },
      select: MEDIA_ASSET_SELECT,
    });
  }

  public async findByIdWithReferences(assetId: string, db: PrismaDbClient = prisma) {
    return db.mediaAsset.findUnique({
      where: { id: assetId },
      select: {
        ...MEDIA_ASSET_SELECT,
        business: {
          select: {
            id: true,
            status: true,
            publicationStatus: true,
            archivedAt: true,
          },
        },
        logoForBranding: {
          select: {
            businessId: true,
            business: {
              select: {
                id: true,
                status: true,
                publicationStatus: true,
                archivedAt: true,
              },
            },
          },
        },
        coverForBranding: {
          select: {
            businessId: true,
            business: {
              select: {
                id: true,
                status: true,
                publicationStatus: true,
                archivedAt: true,
              },
            },
          },
        },
        menuCategoryImages: {
          where: { archivedAt: null },
          select: {
            id: true,
            businessId: true,
            isActive: true,
            business: {
              select: {
                id: true,
                status: true,
                publicationStatus: true,
                archivedAt: true,
              },
            },
          },
        },
        menuItemImages: {
          where: { archivedAt: null },
          select: {
            id: true,
            businessId: true,
            isActive: true,
            business: {
              select: {
                id: true,
                status: true,
                publicationStatus: true,
                archivedAt: true,
              },
            },
          },
        },
      },
    });
  }

  public async markActiveForBusiness(
    assetId: string,
    businessId: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.mediaAsset.update({
      where: { id: assetId },
      data: {
        businessId,
        status: 'ACTIVE',
      },
      select: MEDIA_ASSET_SELECT,
    });
  }

  public async markDeleted(assetId: string, db: PrismaDbClient = prisma) {
    return db.mediaAsset.update({
      where: { id: assetId },
      data: {
        status: 'DELETED',
      },
      select: MEDIA_ASSET_SELECT,
    });
  }

  public async findExpiredPendingAssets(cutoffDate: Date, db: PrismaDbClient = prisma) {
    return db.mediaAsset.findMany({
      where: {
        status: 'PENDING',
        createdAt: {
          lt: cutoffDate,
        },
        logoForBranding: null,
        coverForBranding: null,
        menuCategoryImages: { none: {} },
        menuItemImages: { none: {} },
      },
      select: {
        id: true,
        storageProvider: true,
        storageKey: true,
      },
      take: 100,
    });
  }
}
