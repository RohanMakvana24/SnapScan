import type { Prisma } from '@prisma/client';
import type { AvailabilityStatus, DietaryType, PricingType } from '@snapscan/shared';
import type { MediaAssetRecord } from '../media/media.types';
import type { MenuItemVariantRecord } from '../menu-variants/menu-variant.types';

export interface MenuItemRecord {
  id: string;
  businessId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: Prisma.Decimal;
  compareAtPrice: Prisma.Decimal | null;
  imageAssetId: string | null;
  dietaryType: DietaryType;
  pricingType: PricingType;
  unitLabel: string | null;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
  category: {
    id: string;
    name: string;
    slug: string;
  };
  imageAsset: MediaAssetRecord | null;
  variants: MenuItemVariantRecord[];
}
