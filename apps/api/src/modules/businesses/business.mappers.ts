import {
  DAYS_OF_WEEK,
  type AdminAuditLogDto,
  type AdminBusinessDetailDto,
  type AdminBusinessSummaryDto,
  type BusinessHourDto,
  type OwnerBusinessDetailDto,
  type OwnerBusinessSummaryDto,
  type PublicBusinessProfileDto,
} from '@snapscan/shared';
import { resolveStorageUrl } from '../../integrations/storage/storage.service';
import { mapBrandingRecordToDto } from '../business-branding/business-branding.service';
import type { BusinessRepository } from './business.repository';

type SummaryRecord = Awaited<
  ReturnType<BusinessRepository['findManyAdminPaginated']>
>['items'][number];
type AdminDetailRecord = NonNullable<
  Awaited<ReturnType<BusinessRepository['findAdminDetailById']>>
>;
type OwnerDetailRecord = NonNullable<
  Awaited<ReturnType<BusinessRepository['findOwnerBusinessDetail']>>
>;

const DAY_RANK = new Map(DAYS_OF_WEEK.map((day, idx) => [day, idx]));

export function sortHoursCanonically(hours: BusinessHourDto[]): BusinessHourDto[] {
  return [...hours].sort((a, b) => {
    const dayDiff = (DAY_RANK.get(a.dayOfWeek) ?? 99) - (DAY_RANK.get(b.dayOfWeek) ?? 99);
    if (dayDiff !== 0) {
      return dayDiff;
    }
    return a.sortOrder - b.sortOrder;
  });
}

function resolveSimpleAssetUrl(
  asset: { id: string; storageProvider: string; storageKey: string } | null | undefined,
): string | null {
  if (!asset) {
    return null;
  }
  return resolveStorageUrl({
    id: asset.id,
    provider: asset.storageProvider,
    storageKey: asset.storageKey,
  });
}

export function mapAdminBusinessSummaryToDto(record: SummaryRecord): AdminBusinessSummaryDto {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    tagline: record.tagline,
    status: record.status,
    publicationStatus: record.publicationStatus,
    publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    archivedAt: record.archivedAt ? record.archivedAt.toISOString() : null,
    currency: record.currency,
    timezone: record.timezone,
    defaultLanguage: record.defaultLanguage,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    category: record.category,
    branding: record.branding
      ? {
          primaryColor: record.branding.primaryColor,
          logoUrl: resolveSimpleAssetUrl(record.branding.logoAsset),
          coverUrl: resolveSimpleAssetUrl(record.branding.coverAsset),
        }
      : null,
    owners: record.members.map((m) => ({
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      status: m.user.status,
    })),
  };
}

export function mapAdminBusinessDetailToDto(
  record: AdminDetailRecord,
  recentAuditLogs: AdminAuditLogDto[],
): AdminBusinessDetailDto {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    tagline: record.tagline,
    description: record.description,
    email: record.email,
    phone: record.phone,
    whatsappNumber: record.whatsappNumber,
    websiteUrl: record.websiteUrl,
    createdBy: record.createdBy,
    status: record.status,
    publicationStatus: record.publicationStatus,
    publishedAt: record.publishedAt ? record.publishedAt.toISOString() : null,
    archivedAt: record.archivedAt ? record.archivedAt.toISOString() : null,
    currency: record.currency,
    timezone: record.timezone,
    defaultLanguage: record.defaultLanguage,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    category: record.category,
    branding: record.branding
      ? {
          primaryColor: record.branding.primaryColor,
          logoUrl: resolveSimpleAssetUrl(record.branding.logoAsset),
          coverUrl: resolveSimpleAssetUrl(record.branding.coverAsset),
        }
      : null,
    brandingDetail: record.branding ? mapBrandingRecordToDto(record.branding) : null,
    address: record.address,
    hours: sortHoursCanonically(record.hours),
    owners: record.members.map((m) => ({
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      status: m.user.status,
    })),
    members: record.members.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      fullName: m.user.fullName,
      email: m.user.email,
      phone: m.user.phone,
      status: m.user.status,
      mustChangePassword: m.user.mustChangePassword,
      lastLoginAt: m.user.lastLoginAt ? m.user.lastLoginAt.toISOString() : null,
      assignedAt: m.createdAt.toISOString(),
    })),
    recentAuditLogs,
  };
}

export function mapOwnerBusinessSummaryToDto(record: OwnerDetailRecord): OwnerBusinessSummaryDto {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    tagline: record.tagline,
    description: record.description,
    status: record.status,
    publicationStatus: record.publicationStatus,
    currency: record.currency,
    timezone: record.timezone,
    defaultLanguage: record.defaultLanguage,
    category: record.category,
    branding: record.branding
      ? {
          primaryColor: record.branding.primaryColor,
          secondaryColor: record.branding.secondaryColor,
          accentColor: record.branding.accentColor,
          appearanceMode: record.branding.appearanceMode,
          logoUrl: resolveSimpleAssetUrl(record.branding.logoAsset),
          coverUrl: resolveSimpleAssetUrl(record.branding.coverAsset),
        }
      : null,
  };
}

export function mapOwnerBusinessDetailToDto(record: OwnerDetailRecord): OwnerBusinessDetailDto {
  return {
    ...mapOwnerBusinessSummaryToDto(record),
    email: record.email,
    phone: record.phone,
    whatsappNumber: record.whatsappNumber,
    websiteUrl: record.websiteUrl,
    address: record.address,
    hours: sortHoursCanonically(record.hours),
  };
}

export function mapPublicBusinessProfileToDto(record: OwnerDetailRecord): PublicBusinessProfileDto {
  return {
    name: record.name,
    slug: record.slug,
    tagline: record.tagline,
    description: record.description,
    category: record.category
      ? {
          name: record.category.name,
          slug: record.category.slug,
        }
      : null,
    currency: record.currency,
    timezone: record.timezone,
    defaultLanguage: record.defaultLanguage,
    contact: {
      email: record.email,
      phone: record.phone,
      whatsappNumber: record.whatsappNumber,
      websiteUrl: record.websiteUrl,
    },
    address: record.address
      ? {
          addressLine1: record.address.addressLine1,
          addressLine2: record.address.addressLine2,
          city: record.address.city,
          state: record.address.state,
          country: record.address.country,
          postalCode: record.address.postalCode,
          googleMapsUrl: record.address.googleMapsUrl,
        }
      : null,
    branding: record.branding
      ? {
          primaryColor: record.branding.primaryColor,
          secondaryColor: record.branding.secondaryColor,
          accentColor: record.branding.accentColor,
          appearanceMode: record.branding.appearanceMode,
          logoUrl: resolveSimpleAssetUrl(record.branding.logoAsset),
          coverUrl: resolveSimpleAssetUrl(record.branding.coverAsset),
        }
      : null,
    hours: sortHoursCanonically(record.hours).map((slot) => ({
      dayOfWeek: slot.dayOfWeek,
      openingTime: slot.openingTime,
      closingTime: slot.closingTime,
      closesNextDay: slot.closesNextDay,
      isClosed: slot.isClosed,
      sortOrder: slot.sortOrder,
    })),
  };
}
