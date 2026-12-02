import type { MenuCategoryDto } from '@snapscan/shared';
import type { MediaAssetRecord } from '../media/media.types';

export interface MenuCategoryRecord {
  id: string;
  businessId: string;
  name: string;
  slug: string;
  description: string | null;
  imageAssetId: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
  imageAsset: MediaAssetRecord | null;
  _count: {
    items: number;
  };
}

export type MenuCategoryDtoMapper = (record: MenuCategoryRecord) => MenuCategoryDto;
