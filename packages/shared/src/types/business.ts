import type { DayOfWeek } from '../constants/business';
import type { BusinessStatus, UserStatus } from './tenant';

export type PublicationStatus = 'DRAFT' | 'PUBLISHED' | 'UNPUBLISHED';

export type AppearanceMode = 'LIGHT' | 'DARK' | 'SYSTEM';

export type MediaPurpose =
  'BUSINESS_LOGO' | 'BUSINESS_COVER' | 'MENU_CATEGORY_IMAGE' | 'MENU_ITEM_IMAGE';

export type MediaStatus = 'PENDING' | 'ACTIVE' | 'DELETED';

export interface BusinessCategoryDto {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface BusinessAddressDto {
  id: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  googleMapsUrl: string | null;
}

export interface MediaAssetDto {
  id: string;
  businessId: string | null;
  purpose: MediaPurpose;
  status: MediaStatus;
  mimeType: string;
  fileSize: number;
  width: number;
  height: number;
  originalFileName: string;
  url: string;
  createdAt: string;
}

export interface BusinessBrandingDto {
  id: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  appearanceMode: AppearanceMode;
  logoAssetId: string | null;
  coverAssetId: string | null;
  logoAsset: MediaAssetDto | null;
  coverAsset: MediaAssetDto | null;
}

export interface BusinessHourDto {
  id: string;
  dayOfWeek: DayOfWeek;
  openingTime: string | null;
  closingTime: string | null;
  closesNextDay: boolean;
  isClosed: boolean;
  sortOrder: number;
}

export interface BusinessOwnerMemberDto {
  membershipId: string;
  userId: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  assignedAt: string;
}

export interface AdminAuditLogDto {
  id: string;
  actorId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  businessId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown>;
  requestId: string;
  createdAt: string;
}

export interface AdminBusinessSummaryDto {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  status: BusinessStatus;
  publicationStatus: PublicationStatus;
  publishedAt: string | null;
  archivedAt: string | null;
  currency: string;
  timezone: string;
  defaultLanguage: string;
  createdAt: string;
  updatedAt: string;
  category: BusinessCategoryDto | null;
  branding: {
    primaryColor: string;
    logoUrl: string | null;
    coverUrl: string | null;
  } | null;
  owners: Array<{
    userId: string;
    fullName: string;
    email: string;
    status: UserStatus;
  }>;
}

export interface AdminBusinessDetailDto extends AdminBusinessSummaryDto {
  description: string | null;
  email: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  websiteUrl: string | null;
  createdBy: string | null;
  address: BusinessAddressDto | null;
  brandingDetail: BusinessBrandingDto | null;
  hours: BusinessHourDto[];
  members: BusinessOwnerMemberDto[];
  recentAuditLogs: AdminAuditLogDto[];
}

export interface BusinessStatusCountsDto {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  published: number;
  draft: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedBusinessesResponseData {
  items: AdminBusinessSummaryDto[];
  pagination: PaginationMeta;
  summary: BusinessStatusCountsDto;
}

export interface OwnerSummaryDto {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: UserStatus;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  businesses: Array<{
    membershipId: string;
    businessId: string;
    name: string;
    slug: string;
    status: BusinessStatus;
    publicationStatus: PublicationStatus;
    archivedAt: string | null;
  }>;
}

export interface OwnerDetailDto extends OwnerSummaryDto {
  recentAuditLogs: AdminAuditLogDto[];
}

export interface PaginatedOwnersResponseData {
  items: OwnerSummaryDto[];
  pagination: PaginationMeta;
}

export interface CreateBusinessResponseData {
  business: AdminBusinessDetailDto;
  ownerCreated: boolean;
  generatedTemporaryPassword?: string;
}

export interface CreateOwnerResponseData {
  owner: OwnerSummaryDto;
  generatedTemporaryPassword: string;
}

export interface ResetOwnerPasswordResponseData {
  ownerId: string;
  email: string;
  generatedTemporaryPassword: string;
}

export interface SlugCheckResponseData {
  slug: string;
  available: boolean;
  reserved: boolean;
  reason?: string;
}

export interface OwnerBusinessSummaryDto {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  status: BusinessStatus;
  publicationStatus: PublicationStatus;
  currency: string;
  timezone: string;
  defaultLanguage: string;
  category: BusinessCategoryDto | null;
  branding: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    appearanceMode: AppearanceMode;
    logoUrl: string | null;
    coverUrl: string | null;
  } | null;
}

export interface OwnerBusinessDetailDto extends OwnerBusinessSummaryDto {
  email: string | null;
  phone: string | null;
  whatsappNumber: string | null;
  websiteUrl: string | null;
  address: BusinessAddressDto | null;
  hours: BusinessHourDto[];
}

export interface PublicBusinessProfileDto {
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  category: {
    name: string;
    slug: string;
  } | null;
  currency: string;
  timezone: string;
  defaultLanguage: string;
  contact: {
    email: string | null;
    phone: string | null;
    whatsappNumber: string | null;
    websiteUrl: string | null;
  };
  address: {
    addressLine1: string;
    addressLine2: string | null;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    googleMapsUrl: string | null;
  } | null;
  branding: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    appearanceMode: AppearanceMode;
    logoUrl: string | null;
    coverUrl: string | null;
  } | null;
  hours: Array<{
    dayOfWeek: DayOfWeek;
    openingTime: string | null;
    closingTime: string | null;
    closesNextDay: boolean;
    isClosed: boolean;
    sortOrder: number;
  }>;
}
