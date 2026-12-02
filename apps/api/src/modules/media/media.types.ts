import type { MediaAssetDto, MediaPurpose, MediaStatus } from '@snapscan/shared';

export type AllowedImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export const ALLOWED_IMAGE_MIME_TYPES: readonly AllowedImageMimeType[] = [
  'image/jpeg',
  'image/png',
  'image/webp',
];

export const PURPOSE_MAX_DIMENSIONS: Record<MediaPurpose, { width: number; height: number }> = {
  BUSINESS_LOGO: { width: 1024, height: 1024 },
  BUSINESS_COVER: { width: 1920, height: 1080 },
  MENU_CATEGORY_IMAGE: { width: 1200, height: 900 },
  MENU_ITEM_IMAGE: { width: 1200, height: 1200 },
};

export const MAX_INPUT_IMAGE_PIXELS = 25_000_000;
export const MAX_INPUT_DIMENSION_PX = 12_000;
export const PENDING_ASSET_TTL_MS = 24 * 60 * 60 * 1000;

export function detectImageMimeFromMagicBytes(buffer: Buffer): AllowedImageMimeType | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }

  // WebP: "RIFF" at 0..3 and "WEBP" at 8..11
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export function extensionForMimeType(mimeType: AllowedImageMimeType): 'jpg' | 'png' | 'webp' {
  if (mimeType === 'image/png') {
    return 'png';
  }
  if (mimeType === 'image/webp') {
    return 'webp';
  }
  return 'jpg';
}

export interface MediaAssetRecord {
  id: string;
  businessId: string | null;
  purpose: MediaPurpose;
  status: MediaStatus;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  originalFileName: string;
  storageProvider: string;
  storageKey: string;
  createdAt: Date;
}

export function mapMediaAssetToDto(
  asset: MediaAssetRecord,
  resolveUrl: (asset: { id: string; provider: string; storageKey: string }) => string,
): MediaAssetDto {
  return {
    id: asset.id,
    businessId: asset.businessId,
    purpose: asset.purpose,
    status: asset.status,
    mimeType: asset.mimeType,
    fileSize: asset.fileSize,
    width: asset.width,
    height: asset.height,
    originalFileName: asset.originalFileName,
    url: resolveUrl({
      id: asset.id,
      provider: asset.storageProvider,
      storageKey: asset.storageKey,
    }),
    createdAt: asset.createdAt.toISOString(),
  };
}
