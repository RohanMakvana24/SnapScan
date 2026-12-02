import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { MediaAssetDto, MediaPurpose } from '@snapscan/shared';
import sharp from 'sharp';
import { getEnv } from '../../config/env';
import { prisma } from '../../core/database/prisma';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from '../../core/errors/app-error';
import {
  getProviderByName,
  getStorageProvider,
  resolveStorageUrl,
} from '../../integrations/storage/storage.service';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { MediaRepository } from './media.repository';
import {
  type AllowedImageMimeType,
  detectImageMimeFromMagicBytes,
  extensionForMimeType,
  mapMediaAssetToDto,
  MAX_INPUT_DIMENSION_PX,
  MAX_INPUT_IMAGE_PIXELS,
  PENDING_ASSET_TTL_MS,
  PURPOSE_MAX_DIMENSIONS,
} from './media.types';

function sanitizeOriginalFileName(rawName: string | undefined): string {
  const base = path.basename(rawName || 'upload').replace(/[^\w.-]+/g, '_');
  const trimmed = base.slice(0, 120);
  return trimmed.length > 0 ? trimmed : 'upload';
}

export interface UploadImageInput {
  file: Express.Multer.File | undefined;
  purpose: MediaPurpose;
  businessId?: string;
  uploadSessionId?: string;
  actorId: string;
  requestId: string;
}

export class MediaService {
  constructor(private readonly repository = new MediaRepository()) {}

  public async uploadImage(input: UploadImageInput): Promise<MediaAssetDto> {
    if (!input.file || !Buffer.isBuffer(input.file.buffer) || input.file.buffer.length === 0) {
      throw new ValidationError('An image file is required', [
        { field: 'file', message: 'Select a JPEG, PNG, or WebP image file to upload' },
      ]);
    }

    const env = getEnv();
    const maxBytes = env.MAX_IMAGE_SIZE_MB * 1024 * 1024;
    if (input.file.buffer.length > maxBytes) {
      throw new ValidationError(
        `Image exceeds maximum allowed size of ${env.MAX_IMAGE_SIZE_MB} MB`,
        [
          {
            field: 'file',
            message: `Maximum image size is ${env.MAX_IMAGE_SIZE_MB} MB`,
          },
        ],
      );
    }

    if (input.businessId) {
      const targetBusiness = await prisma.business.findUnique({
        where: { id: input.businessId },
        select: { id: true, archivedAt: true },
      });
      if (!targetBusiness || targetBusiness.archivedAt !== null) {
        throw new NotFoundError('Target business was not found');
      }
    }

    const detectedMime = detectImageMimeFromMagicBytes(input.file.buffer);
    if (!detectedMime) {
      throw new ValidationError(
        'Unsupported or invalid image file. Only JPEG, PNG, and WebP images are permitted.',
        [{ field: 'file', message: 'Invalid image signature. Allowed types: JPEG, PNG, WebP' }],
      );
    }

    let processedBuffer: Buffer;
    let outputWidth: number;
    let outputHeight: number;
    let outputMime: AllowedImageMimeType = detectedMime;

    try {
      const pipeline = sharp(input.file.buffer, {
        limitInputPixels: MAX_INPUT_IMAGE_PIXELS,
        failOn: 'error',
      });

      const metadata = await pipeline.metadata();
      if (
        !metadata.width ||
        !metadata.height ||
        metadata.width > MAX_INPUT_DIMENSION_PX ||
        metadata.height > MAX_INPUT_DIMENSION_PX
      ) {
        throw new ValidationError('Image dimensions exceed permitted safety limits', [
          {
            field: 'file',
            message: `Image width and height must be at most ${MAX_INPUT_DIMENSION_PX}px`,
          },
        ]);
      }

      const bounds = PURPOSE_MAX_DIMENSIONS[input.purpose];
      let transformed = pipeline.rotate().resize({
        width: bounds.width,
        height: bounds.height,
        fit: 'inside',
        withoutEnlargement: true,
      });

      const isMenuAsset =
        input.purpose === 'MENU_CATEGORY_IMAGE' || input.purpose === 'MENU_ITEM_IMAGE';

      // Omit .withMetadata() intentionally so EXIF, GPS, and embedded profiles are stripped.
      if (isMenuAsset) {
        transformed = transformed.webp({ quality: 86, alphaQuality: 95 });
        outputMime = 'image/webp';
      } else if (detectedMime === 'image/png') {
        transformed = transformed.png({ compressionLevel: 9 });
        outputMime = 'image/png';
      } else if (detectedMime === 'image/webp') {
        transformed = transformed.webp({ quality: 88, alphaQuality: 95 });
        outputMime = 'image/webp';
      } else {
        transformed = transformed.jpeg({ quality: 86, mozjpeg: true });
        outputMime = 'image/jpeg';
      }

      const rendered = await transformed.toBuffer({ resolveWithObject: true });
      processedBuffer = rendered.data;
      outputWidth = rendered.info.width;
      outputHeight = rendered.info.height;
    } catch (error) {
      if (error instanceof ValidationError) {
        throw error;
      }
      throw new ValidationError('Failed to process uploaded image', [
        { field: 'file', message: 'Uploaded file could not be decoded as a valid raster image' },
      ]);
    }

    const assetId = randomUUID();
    const ext = extensionForMimeType(outputMime);
    const scopeSegment = input.businessId ? `businesses/${input.businessId}` : 'staging';
    const purposeFolder =
      input.purpose === 'BUSINESS_LOGO'
        ? 'logo'
        : input.purpose === 'BUSINESS_COVER'
          ? 'cover'
          : input.purpose === 'MENU_CATEGORY_IMAGE'
            ? 'menu-categories'
            : 'menu-items';
    const storageKey = `${scopeSegment}/${purposeFolder}/${assetId}.${ext}`;
    const originalFileName = sanitizeOriginalFileName(input.file.originalname);

    const storageProvider = getStorageProvider();
    const putResult = await storageProvider.putObject({
      storageKey,
      buffer: processedBuffer,
      mimeType: outputMime,
    });

    try {
      const created = await prisma.$transaction(async (tx) => {
        const asset = await this.repository.create(
          {
            id: assetId,
            businessId: input.businessId ?? null,
            uploadSessionId: input.uploadSessionId ?? null,
            uploadedBy: input.actorId,
            purpose: input.purpose,
            storageProvider: putResult.provider,
            storageKey: putResult.storageKey,
            mimeType: outputMime,
            fileSize: putResult.sizeBytes,
            width: outputWidth,
            height: outputHeight,
            originalFileName,
            status: 'PENDING',
          },
          tx,
        );

        await recordAuditEvent(
          {
            actorId: input.actorId,
            businessId: input.businessId ?? null,
            action: AUDIT_ACTIONS.MEDIA_UPLOADED,
            entityType: 'media_asset',
            entityId: asset.id,
            metadata: {
              purpose: asset.purpose,
              provider: asset.storageProvider,
              mimeType: asset.mimeType,
              fileSize: asset.fileSize,
              width: asset.width,
              height: asset.height,
            },
            requestId: input.requestId,
          },
          tx,
        );

        return asset;
      });

      return mapMediaAssetToDto(created, resolveStorageUrl);
    } catch (error) {
      await storageProvider.deleteObject(putResult.storageKey).catch(() => {});
      throw error;
    }
  }

  public async attachAssetToBusiness(
    params: {
      assetId: string;
      businessId: string;
      expectedPurpose: MediaPurpose;
    },
    db: PrismaDbClient = prisma,
  ) {
    const asset = await this.repository.findByIdWithReferences(params.assetId, db);
    if (!asset || asset.status === 'DELETED') {
      const label =
        params.expectedPurpose === 'BUSINESS_LOGO'
          ? 'logo'
          : params.expectedPurpose === 'BUSINESS_COVER'
            ? 'cover'
            : params.expectedPurpose === 'MENU_CATEGORY_IMAGE'
              ? 'menu category'
              : 'menu item';
      throw new NotFoundError(`Business ${label} media asset was not found`);
    }

    if (asset.purpose !== params.expectedPurpose) {
      const field =
        params.expectedPurpose === 'BUSINESS_LOGO'
          ? 'logoAssetId'
          : params.expectedPurpose === 'BUSINESS_COVER'
            ? 'coverAssetId'
            : 'imageAssetId';
      throw new ValidationError('Media asset purpose does not match target field', [
        {
          field,
          message: `Selected media asset must have purpose ${params.expectedPurpose}`,
        },
      ]);
    }

    if (asset.businessId && asset.businessId !== params.businessId) {
      throw new ForbiddenError('Media asset belongs to a different business');
    }

    if (asset.logoForBranding && asset.logoForBranding.businessId !== params.businessId) {
      throw new ConflictError('Media asset is already attached to another business');
    }

    if (asset.coverForBranding && asset.coverForBranding.businessId !== params.businessId) {
      throw new ConflictError('Media asset is already attached to another business');
    }

    if (asset.menuCategoryImages.some((cat) => cat.businessId !== params.businessId)) {
      throw new ConflictError('Media asset is already attached to another business');
    }

    if (asset.menuItemImages.some((item) => item.businessId !== params.businessId)) {
      throw new ConflictError('Media asset is already attached to another business');
    }

    return this.repository.markActiveForBusiness(asset.id, params.businessId, db);
  }

  public async getMediaContent(
    assetId: string,
    actor:
      | {
          userId: string;
          role: 'SUPER_ADMIN' | 'BUSINESS_OWNER';
          businesses: Array<{ businessId: string }>;
        }
      | undefined,
  ): Promise<{
    buffer: Buffer;
    mimeType: string;
    isPublic: boolean;
  }> {
    const asset = await this.repository.findByIdWithReferences(assetId);
    if (!asset || asset.status === 'DELETED') {
      throw new NotFoundError('Media asset was not found');
    }

    const attachedPublicBusinesses = [
      asset.logoForBranding?.business ?? null,
      asset.coverForBranding?.business ?? null,
      ...asset.menuCategoryImages.filter((c) => c.isActive).map((c) => c.business),
      ...asset.menuItemImages.filter((i) => i.isActive).map((i) => i.business),
    ].filter((biz): biz is NonNullable<typeof biz> => biz !== null);

    const isPubliclyPublished =
      asset.status === 'ACTIVE' &&
      attachedPublicBusinesses.some(
        (biz) =>
          biz.status === 'ACTIVE' &&
          biz.publicationStatus === 'PUBLISHED' &&
          biz.archivedAt === null,
      );

    if (!isPubliclyPublished) {
      if (!actor) {
        throw new UnauthorizedError('Authentication required to view this media asset');
      }

      if (actor.role !== 'SUPER_ADMIN') {
        const ownsAssetBusiness =
          asset.businessId !== null &&
          actor.businesses.some((membership) => membership.businessId === asset.businessId);
        if (!ownsAssetBusiness) {
          throw new ForbiddenError('You do not have permission to access this media asset');
        }
      }
    }

    const provider = getProviderByName(asset.storageProvider);
    const buffer = await provider.readObject(asset.storageKey);

    return {
      buffer,
      mimeType: asset.mimeType,
      isPublic: isPubliclyPublished,
    };
  }

  public async deleteMediaAsset(params: {
    assetId: string;
    actorId: string;
    requestId: string;
  }): Promise<void> {
    const asset = await this.repository.findByIdWithReferences(params.assetId);
    if (!asset || asset.status === 'DELETED') {
      throw new NotFoundError('Media asset was not found');
    }

    if (
      asset.logoForBranding ||
      asset.coverForBranding ||
      asset.menuCategoryImages.length > 0 ||
      asset.menuItemImages.length > 0
    ) {
      throw new ConflictError(
        'Cannot delete a media asset that is actively referenced by a business or menu',
      );
    }

    await prisma.$transaction(async (tx) => {
      await this.repository.markDeleted(asset.id, tx);
      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: asset.businessId,
          action: AUDIT_ACTIONS.MEDIA_REMOVED,
          entityType: 'media_asset',
          entityId: asset.id,
          metadata: {
            purpose: asset.purpose,
            provider: asset.storageProvider,
          },
          requestId: params.requestId,
        },
        tx,
      );
    });

    const provider = getProviderByName(asset.storageProvider);
    await provider.deleteObject(asset.storageKey).catch(() => {});
  }

  public async cleanupExpiredPendingAssets(): Promise<number> {
    const cutoff = new Date(Date.now() - PENDING_ASSET_TTL_MS);
    const expired = await this.repository.findExpiredPendingAssets(cutoff);
    let cleaned = 0;

    for (const asset of expired) {
      const provider = getProviderByName(asset.storageProvider);
      await provider.deleteObject(asset.storageKey).catch(() => {});
      await this.repository.markDeleted(asset.id);
      cleaned += 1;
    }

    return cleaned;
  }
}
