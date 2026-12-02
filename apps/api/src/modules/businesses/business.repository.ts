import type { Prisma } from '@prisma/client';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';
import { BUSINESS_BRANDING_SELECT } from '../business-branding/business-branding.repository';
import { BUSINESS_CATEGORY_SELECT } from '../business-categories/business-category.repository';
import { BUSINESS_HOUR_SELECT } from '../business-hours/business-hours.repository';
import { AUDIT_LOG_SELECT } from '../business-owners/owner.repository';
import type { ListBusinessesQuery } from './business.validation';

export const BUSINESS_SUMMARY_SELECT = {
  id: true,
  name: true,
  slug: true,
  tagline: true,
  status: true,
  publicationStatus: true,
  publishedAt: true,
  archivedAt: true,
  currency: true,
  timezone: true,
  defaultLanguage: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: BUSINESS_CATEGORY_SELECT,
  },
  branding: {
    select: {
      primaryColor: true,
      logoAsset: {
        select: {
          id: true,
          storageProvider: true,
          storageKey: true,
        },
      },
      coverAsset: {
        select: {
          id: true,
          storageProvider: true,
          storageKey: true,
        },
      },
    },
  },
  members: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
        },
      },
    },
  },
} as const;

export const BUSINESS_DETAIL_SELECT = {
  ...BUSINESS_SUMMARY_SELECT,
  description: true,
  email: true,
  phone: true,
  whatsappNumber: true,
  websiteUrl: true,
  createdBy: true,
  address: {
    select: {
      id: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      state: true,
      country: true,
      postalCode: true,
      googleMapsUrl: true,
    },
  },
  branding: {
    select: BUSINESS_BRANDING_SELECT,
  },
  hours: {
    select: BUSINESS_HOUR_SELECT,
  },
  members: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      createdAt: true,
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          status: true,
          mustChangePassword: true,
          lastLoginAt: true,
        },
      },
    },
  },
} as const;

export const OWNER_BUSINESS_DETAIL_SELECT = {
  id: true,
  name: true,
  slug: true,
  tagline: true,
  description: true,
  status: true,
  publicationStatus: true,
  currency: true,
  timezone: true,
  defaultLanguage: true,
  email: true,
  phone: true,
  whatsappNumber: true,
  websiteUrl: true,
  category: {
    select: BUSINESS_CATEGORY_SELECT,
  },
  address: {
    select: {
      id: true,
      addressLine1: true,
      addressLine2: true,
      city: true,
      state: true,
      country: true,
      postalCode: true,
      googleMapsUrl: true,
    },
  },
  branding: {
    select: {
      primaryColor: true,
      secondaryColor: true,
      accentColor: true,
      appearanceMode: true,
      logoAsset: {
        select: { id: true, storageProvider: true, storageKey: true },
      },
      coverAsset: {
        select: { id: true, storageProvider: true, storageKey: true },
      },
    },
  },
  hours: {
    select: BUSINESS_HOUR_SELECT,
  },
} as const;

export class BusinessRepository {
  public async findSlugCollision(
    slug: string,
    excludeBusinessId?: string,
    db: PrismaDbClient = prisma,
  ) {
    return db.business.findFirst({
      where: {
        slug,
        ...(excludeBusinessId ? { NOT: { id: excludeBusinessId } } : {}),
      },
      select: { id: true, slug: true },
    });
  }

  public async findManyAdminPaginated(query: ListBusinessesQuery, db: PrismaDbClient = prisma) {
    const where: Prisma.BusinessWhereInput = {
      ...(query.includeArchived ? {} : { archivedAt: null }),
      ...(query.status !== 'ALL' ? { status: query.status } : {}),
      ...(query.publicationStatus !== 'ALL' ? { publicationStatus: query.publicationStatus } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search } },
              { slug: { contains: query.search } },
              { address: { city: { contains: query.search } } },
              { category: { name: { contains: query.search } } },
            ],
          }
        : {}),
    };

    const nonArchivedScope: Prisma.BusinessWhereInput = { archivedAt: null };

    const [total, items, totalNonArchived, active, inactive, suspended, published, draft] =
      await Promise.all([
        db.business.count({ where }),
        db.business.findMany({
          where,
          orderBy: { [query.sortBy]: query.sortOrder },
          skip: (query.page - 1) * query.limit,
          take: query.limit,
          select: BUSINESS_SUMMARY_SELECT,
        }),
        db.business.count({ where: nonArchivedScope }),
        db.business.count({ where: { ...nonArchivedScope, status: 'ACTIVE' } }),
        db.business.count({ where: { ...nonArchivedScope, status: 'INACTIVE' } }),
        db.business.count({ where: { ...nonArchivedScope, status: 'SUSPENDED' } }),
        db.business.count({
          where: { ...nonArchivedScope, publicationStatus: 'PUBLISHED' },
        }),
        db.business.count({ where: { ...nonArchivedScope, publicationStatus: 'DRAFT' } }),
      ]);

    return {
      total,
      items,
      summary: {
        total: totalNonArchived,
        active,
        inactive,
        suspended,
        published,
        draft,
      },
    };
  }

  public async findAdminDetailById(businessId: string, db: PrismaDbClient = prisma) {
    return db.business.findUnique({
      where: { id: businessId },
      select: BUSINESS_DETAIL_SELECT,
    });
  }

  public async findBusinessAuditLogs(businessId: string, db: PrismaDbClient = prisma) {
    return db.auditLog.findMany({
      where: {
        OR: [{ businessId }, { entityType: 'business', entityId: businessId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 25,
      select: AUDIT_LOG_SELECT,
    });
  }

  public async findOwnerBusinesses(userId: string, db: PrismaDbClient = prisma) {
    return db.business.findMany({
      where: {
        archivedAt: null,
        members: {
          some: { userId },
        },
      },
      orderBy: { createdAt: 'asc' },
      select: OWNER_BUSINESS_DETAIL_SELECT,
    });
  }

  public async findOwnerBusinessDetail(businessId: string, db: PrismaDbClient = prisma) {
    return db.business.findFirst({
      where: {
        id: businessId,
        archivedAt: null,
      },
      select: OWNER_BUSINESS_DETAIL_SELECT,
    });
  }

  public async findPublicBusinessBySlug(slug: string, db: PrismaDbClient = prisma) {
    return db.business.findFirst({
      where: {
        slug,
        status: 'ACTIVE',
        publicationStatus: 'PUBLISHED',
        archivedAt: null,
      },
      select: OWNER_BUSINESS_DETAIL_SELECT,
    });
  }
}
