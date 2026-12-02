import {
  isReservedBusinessSlug,
  slugifyBusinessName,
  type AdminBusinessDetailDto,
  type BusinessStatus,
  type CreateBusinessResponseData,
  type OwnerBusinessDetailDto,
  type OwnerBusinessSummaryDto,
  type PaginatedBusinessesResponseData,
  type PublicationStatus,
  type PublicBusinessProfileDto,
  type SlugCheckResponseData,
} from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/app-error';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { BusinessBrandingService } from '../business-branding/business-branding.service';
import { BusinessCategoryService } from '../business-categories/business-category.service';
import {
  buildDefaultWeeklyHours,
  BusinessHoursService,
} from '../business-hours/business-hours.service';
import { mapAuditLogRecordToDto, OwnerService } from '../business-owners/owner.service';
import {
  mapAdminBusinessDetailToDto,
  mapAdminBusinessSummaryToDto,
  mapOwnerBusinessDetailToDto,
  mapOwnerBusinessSummaryToDto,
  mapPublicBusinessProfileToDto,
} from './business.mappers';
import { BusinessRepository } from './business.repository';
import {
  BUSINESS_SLUG_REGEX,
  type CreateBusinessInput,
  type ListBusinessesQuery,
  type UpdateBusinessInput,
} from './business.validation';

export class BusinessService {
  constructor(
    private readonly repository = new BusinessRepository(),
    private readonly categoryService = new BusinessCategoryService(),
    private readonly brandingService = new BusinessBrandingService(),
    private readonly hoursService = new BusinessHoursService(),
    private readonly ownerService = new OwnerService(),
  ) {}

  public async checkSlugAvailability(
    rawSlug: string,
    excludeBusinessId?: string,
  ): Promise<SlugCheckResponseData> {
    const normalized = rawSlug.trim().toLowerCase();

    if (normalized.length < 3 || normalized.length > 80 || !BUSINESS_SLUG_REGEX.test(normalized)) {
      return {
        slug: normalized,
        available: false,
        reserved: false,
        reason:
          'Slug must be 3 to 80 characters using lowercase letters, numbers, and single hyphens',
      };
    }

    if (isReservedBusinessSlug(normalized)) {
      return {
        slug: normalized,
        available: false,
        reserved: true,
        reason: 'This URL slug is reserved by SnapScan',
      };
    }

    const collision = await this.repository.findSlugCollision(normalized, excludeBusinessId);
    if (collision) {
      return {
        slug: normalized,
        available: false,
        reserved: false,
        reason: 'This business URL slug is already in use',
      };
    }

    return {
      slug: normalized,
      available: true,
      reserved: false,
    };
  }

  private async resolveValidAvailableSlug(
    candidateSlug: string,
    excludeBusinessId?: string,
    db?: PrismaDbClient,
  ): Promise<string> {
    const normalized = candidateSlug.trim().toLowerCase();
    if (normalized.length < 3 || normalized.length > 80 || !BUSINESS_SLUG_REGEX.test(normalized)) {
      throw new ValidationError('Business URL slug is invalid', [
        {
          field: 'slug',
          message: 'Slug must be 3 to 80 lowercase letters, digits, or single hyphens',
        },
      ]);
    }

    if (isReservedBusinessSlug(normalized)) {
      throw new ValidationError('Business URL slug is reserved', [
        { field: 'slug', message: `Slug "${normalized}" is reserved and cannot be used` },
      ]);
    }

    const collision = await this.repository.findSlugCollision(normalized, excludeBusinessId, db);
    if (collision) {
      throw new ConflictError(`Business URL slug "${normalized}" is already in use`);
    }

    return normalized;
  }

  public async listBusinesses(
    query: ListBusinessesQuery,
  ): Promise<PaginatedBusinessesResponseData> {
    const result = await this.repository.findManyAdminPaginated(query);

    return {
      items: result.items.map(mapAdminBusinessSummaryToDto),
      pagination: {
        page: query.page,
        limit: query.limit,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / query.limit)),
      },
      summary: result.summary,
    };
  }

  public async getAdminBusinessDetail(businessId: string): Promise<AdminBusinessDetailDto> {
    const [detail, logs] = await Promise.all([
      this.repository.findAdminDetailById(businessId),
      this.repository.findBusinessAuditLogs(businessId),
    ]);

    if (!detail) {
      throw new NotFoundError('Business was not found');
    }

    return mapAdminBusinessDetailToDto(detail, logs.map(mapAuditLogRecordToDto));
  }

  public async createBusiness(params: {
    input: CreateBusinessInput;
    actorId: string;
    requestId: string;
  }): Promise<CreateBusinessResponseData> {
    const { input } = params;
    const rawSlug = input.slug ?? slugifyBusinessName(input.name);
    const hoursInput = input.hours ?? buildDefaultWeeklyHours();
    const brandingInput = input.branding ?? {
      logoAssetId: null,
      coverAssetId: null,
      primaryColor: '#0F766E',
      secondaryColor: '#141413',
      accentColor: '#D97706',
      appearanceMode: 'LIGHT' as const,
    };

    const result = await prisma.$transaction(async (tx) => {
      const slug = await this.resolveValidAvailableSlug(rawSlug, undefined, tx);
      await this.categoryService.assertActiveCategory(input.categoryId, tx);

      const publishedNow = input.publicationStatus === 'PUBLISHED';
      const business = await tx.business.create({
        data: {
          name: input.name,
          slug,
          categoryId: input.categoryId,
          tagline: input.tagline ?? null,
          description: input.description ?? null,
          email: input.email ?? null,
          phone: input.phone ?? null,
          whatsappNumber: input.whatsappNumber ?? null,
          websiteUrl: input.websiteUrl ?? null,
          currency: input.currency,
          timezone: input.timezone,
          defaultLanguage: input.defaultLanguage,
          status: input.initialStatus,
          publicationStatus: input.publicationStatus,
          publishedAt: publishedNow ? new Date() : null,
          createdBy: params.actorId,
        },
        select: { id: true, slug: true },
      });

      await tx.businessAddress.create({
        data: {
          businessId: business.id,
          addressLine1: input.address.addressLine1,
          addressLine2: input.address.addressLine2 ?? null,
          city: input.address.city,
          state: input.address.state,
          country: input.address.country,
          postalCode: input.address.postalCode,
          googleMapsUrl: input.address.googleMapsUrl ?? null,
        },
      });

      await this.brandingService.upsertBrandingInTransaction(business.id, brandingInput, tx);

      await this.hoursService.setHoursInTransaction(business.id, hoursInput, tx);

      const ownerResult = await this.ownerService.resolveAndAssignOwnerInTransaction(
        {
          businessId: business.id,
          input: input.owner,
          actorId: params.actorId,
          requestId: params.requestId,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: business.id,
          action: AUDIT_ACTIONS.BUSINESS_CREATED,
          entityType: 'business',
          entityId: business.id,
          metadata: {
            slug: business.slug,
            status: input.initialStatus,
            publicationStatus: input.publicationStatus,
          },
          requestId: params.requestId,
        },
        tx,
      );

      if (publishedNow) {
        await recordAuditEvent(
          {
            actorId: params.actorId,
            businessId: business.id,
            action: AUDIT_ACTIONS.BUSINESS_PUBLISHED,
            entityType: 'business',
            entityId: business.id,
            metadata: {
              slug: business.slug,
              publishedDuringOnboarding: true,
            },
            requestId: params.requestId,
          },
          tx,
        );
      }

      return {
        businessId: business.id,
        ownerCreated: ownerResult.ownerCreated,
        generatedTemporaryPassword: ownerResult.generatedTemporaryPassword,
      };
    });

    const business = await this.getAdminBusinessDetail(result.businessId);
    return {
      business,
      ownerCreated: result.ownerCreated,
      ...(result.generatedTemporaryPassword
        ? { generatedTemporaryPassword: result.generatedTemporaryPassword }
        : {}),
    };
  }

  public async updateBusiness(params: {
    businessId: string;
    input: UpdateBusinessInput;
    actorId: string;
    requestId: string;
  }): Promise<AdminBusinessDetailDto> {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.business.findUnique({
        where: { id: params.businessId },
        select: {
          id: true,
          slug: true,
          publicationStatus: true,
          publishedAt: true,
          archivedAt: true,
        },
      });

      if (!existing) {
        throw new NotFoundError('Business was not found');
      }
      if (existing.archivedAt !== null) {
        throw new ConflictError('Archived businesses cannot be modified');
      }

      let nextSlug = existing.slug;
      if (params.input.slug !== undefined && params.input.slug !== existing.slug) {
        if (existing.publishedAt !== null || existing.publicationStatus === 'PUBLISHED') {
          throw new ConflictError(
            'Business URL slug cannot be changed once the business has been published',
          );
        }
        nextSlug = await this.resolveValidAvailableSlug(params.input.slug, existing.id, tx);
      }

      await this.categoryService.assertActiveCategory(params.input.categoryId, tx);

      await tx.business.update({
        where: { id: existing.id },
        data: {
          name: params.input.name,
          slug: nextSlug,
          categoryId: params.input.categoryId,
          tagline: params.input.tagline ?? null,
          description: params.input.description ?? null,
          email: params.input.email ?? null,
          phone: params.input.phone ?? null,
          whatsappNumber: params.input.whatsappNumber ?? null,
          websiteUrl: params.input.websiteUrl ?? null,
          currency: params.input.currency,
          timezone: params.input.timezone,
          defaultLanguage: params.input.defaultLanguage,
        },
      });

      if (params.input.address) {
        await tx.businessAddress.upsert({
          where: { businessId: existing.id },
          create: {
            businessId: existing.id,
            addressLine1: params.input.address.addressLine1,
            addressLine2: params.input.address.addressLine2 ?? null,
            city: params.input.address.city,
            state: params.input.address.state,
            country: params.input.address.country,
            postalCode: params.input.address.postalCode,
            googleMapsUrl: params.input.address.googleMapsUrl ?? null,
          },
          update: {
            addressLine1: params.input.address.addressLine1,
            addressLine2: params.input.address.addressLine2 ?? null,
            city: params.input.address.city,
            state: params.input.address.state,
            country: params.input.address.country,
            postalCode: params.input.address.postalCode,
            googleMapsUrl: params.input.address.googleMapsUrl ?? null,
          },
        });
      }

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: existing.id,
          action: AUDIT_ACTIONS.BUSINESS_UPDATED,
          entityType: 'business',
          entityId: existing.id,
          metadata: {
            slugChanged: nextSlug !== existing.slug,
            updatedAddress: Boolean(params.input.address),
          },
          requestId: params.requestId,
        },
        tx,
      );
    });

    return this.getAdminBusinessDetail(params.businessId);
  }

  public async updateBusinessStatus(params: {
    businessId: string;
    status: BusinessStatus;
    reason?: string;
    actorId: string;
    requestId: string;
  }): Promise<AdminBusinessDetailDto> {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.business.findUnique({
        where: { id: params.businessId },
        select: {
          id: true,
          status: true,
          archivedAt: true,
          _count: { select: { members: true } },
        },
      });

      if (!existing) {
        throw new NotFoundError('Business was not found');
      }
      if (existing.archivedAt !== null) {
        throw new ConflictError('Archived businesses cannot change operational status');
      }
      if (params.status === 'ACTIVE' && existing._count.members < 1) {
        throw new ConflictError(
          'Assign at least one business owner before activating this business',
        );
      }

      await tx.business.update({
        where: { id: existing.id },
        data: { status: params.status },
      });

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: existing.id,
          action: AUDIT_ACTIONS.BUSINESS_STATUS_CHANGED,
          entityType: 'business',
          entityId: existing.id,
          metadata: {
            previousStatus: existing.status,
            newStatus: params.status,
            reason: params.reason ?? null,
          },
          requestId: params.requestId,
        },
        tx,
      );
    });

    return this.getAdminBusinessDetail(params.businessId);
  }

  public async updatePublicationStatus(params: {
    businessId: string;
    publicationStatus: PublicationStatus;
    actorId: string;
    requestId: string;
  }): Promise<AdminBusinessDetailDto> {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.business.findUnique({
        where: { id: params.businessId },
        select: {
          id: true,
          status: true,
          publicationStatus: true,
          publishedAt: true,
          archivedAt: true,
          _count: { select: { members: true } },
        },
      });

      if (!existing) {
        throw new NotFoundError('Business was not found');
      }
      if (existing.archivedAt !== null) {
        throw new ConflictError('Archived businesses cannot change publication status');
      }

      if (params.publicationStatus === 'PUBLISHED') {
        if (existing.status !== 'ACTIVE') {
          throw new ConflictError('Only ACTIVE businesses can be published');
        }
        if (existing._count.members < 1) {
          throw new ConflictError(
            'Assign at least one business owner before publishing this business',
          );
        }
      }

      await tx.business.update({
        where: { id: existing.id },
        data: {
          publicationStatus: params.publicationStatus,
          ...(params.publicationStatus === 'PUBLISHED' && !existing.publishedAt
            ? { publishedAt: new Date() }
            : {}),
        },
      });

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: existing.id,
          action:
            params.publicationStatus === 'PUBLISHED'
              ? AUDIT_ACTIONS.BUSINESS_PUBLISHED
              : AUDIT_ACTIONS.BUSINESS_UNPUBLISHED,
          entityType: 'business',
          entityId: existing.id,
          metadata: {
            previousPublicationStatus: existing.publicationStatus,
            newPublicationStatus: params.publicationStatus,
          },
          requestId: params.requestId,
        },
        tx,
      );
    });

    return this.getAdminBusinessDetail(params.businessId);
  }

  public async archiveBusiness(params: {
    businessId: string;
    actorId: string;
    requestId: string;
  }): Promise<AdminBusinessDetailDto> {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.business.findUnique({
        where: { id: params.businessId },
        select: { id: true, slug: true, archivedAt: true },
      });

      if (!existing) {
        throw new NotFoundError('Business was not found');
      }
      if (existing.archivedAt !== null) {
        throw new ConflictError('Business is already archived');
      }

      const now = new Date();
      await tx.business.update({
        where: { id: existing.id },
        data: {
          archivedAt: now,
          status: 'INACTIVE',
          publicationStatus: 'UNPUBLISHED',
        },
      });

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: existing.id,
          action: AUDIT_ACTIONS.BUSINESS_ARCHIVED,
          entityType: 'business',
          entityId: existing.id,
          metadata: {
            slug: existing.slug,
            archivedAt: now.toISOString(),
          },
          requestId: params.requestId,
        },
        tx,
      );
    });

    return this.getAdminBusinessDetail(params.businessId);
  }

  public async listOwnerBusinesses(userId: string): Promise<OwnerBusinessSummaryDto[]> {
    const records = await this.repository.findOwnerBusinesses(userId);
    return records.map(mapOwnerBusinessSummaryToDto);
  }

  public async getOwnerBusinessDetail(businessId: string): Promise<OwnerBusinessDetailDto> {
    const record = await this.repository.findOwnerBusinessDetail(businessId);
    if (!record) {
      throw new NotFoundError('Business was not found');
    }
    return mapOwnerBusinessDetailToDto(record);
  }

  public async getPublicBusinessProfile(slug: string): Promise<PublicBusinessProfileDto> {
    const record = await this.repository.findPublicBusinessBySlug(slug.trim().toLowerCase());
    if (!record) {
      throw new NotFoundError('Business profile is not available');
    }
    return mapPublicBusinessProfileToDto(record);
  }
}
