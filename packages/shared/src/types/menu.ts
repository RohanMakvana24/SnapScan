import type {
  AvailabilityStatus,
  DefaultMenuView,
  DietaryType,
  PricingType,
  SocialPlatform,
} from '../constants/menu';
import type { MediaAssetDto, PaginationMeta, PublicBusinessProfileDto } from './business';

export interface MenuCategoryDto {
  id: string;
  businessId: string;
  name: string;
  slug: string;
  description: string | null;
  imageAssetId: string | null;
  imageUrl: string | null;
  imageAsset: MediaAssetDto | null;
  sortOrder: number;
  isActive: boolean;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
}

export interface MenuItemVariantDto {
  id: string;
  businessId: string;
  menuItemId: string;
  name: string;
  price: string;
  compareAtPrice: string | null;
  unitLabel: string | null;
  availabilityStatus: AvailabilityStatus;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuItemDto {
  id: string;
  businessId: string;
  categoryId: string;
  categoryName: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: string;
  startingPrice: string;
  compareAtPrice: string | null;
  imageAssetId: string | null;
  imageUrl: string | null;
  imageAsset: MediaAssetDto | null;
  dietaryType: DietaryType;
  pricingType: PricingType;
  unitLabel: string | null;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  variants: MenuItemVariantDto[];
}

export interface MenuItemsSummaryDto {
  total: number;
  available: number;
  outOfStock: number;
  temporarilyUnavailable: number;
  featured: number;
}

export interface PaginatedMenuItemsResponseData {
  items: MenuItemDto[];
  pagination: PaginationMeta;
  summary: MenuItemsSummaryDto;
}

export interface SocialLinkDto {
  id: string;
  businessId: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MenuSettingsDto {
  id: string;
  businessId: string;
  showProductImages: boolean;
  showDescriptions: boolean;
  showDietaryIndicators: boolean;
  showUnavailableItems: boolean;
  showFeaturedItems: boolean;
  showSocialLinks: boolean;
  defaultMenuView: DefaultMenuView;
  updatedAt: string;
}

export interface BusinessMenuBundleDto {
  businessId: string;
  categories: MenuCategoryDto[];
  items: MenuItemDto[];
  settings: MenuSettingsDto;
  socialLinks: SocialLinkDto[];
}

export interface PublicMenuVariantDto {
  id: string;
  name: string;
  price: string;
  compareAtPrice: string | null;
  unitLabel: string | null;
  availabilityStatus: AvailabilityStatus;
  sortOrder: number;
}

export interface PublicMenuItemDto {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string | null;
  basePrice: string;
  startingPrice: string;
  compareAtPrice: string | null;
  imageUrl: string | null;
  dietaryType: DietaryType;
  pricingType: PricingType;
  unitLabel: string | null;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  sortOrder: number;
  variants: PublicMenuVariantDto[];
}

export interface PublicMenuCategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
  items: PublicMenuItemDto[];
}

export interface PublicSocialLinkDto {
  id: string;
  platform: SocialPlatform;
  label: string;
  url: string;
  sortOrder: number;
}

export interface PublicBusinessMenuDto {
  business: PublicBusinessProfileDto;
  settings: Omit<MenuSettingsDto, 'id' | 'businessId' | 'updatedAt'>;
  categories: PublicMenuCategoryDto[];
  featuredItems: PublicMenuItemDto[];
  socialLinks: PublicSocialLinkDto[];
}
