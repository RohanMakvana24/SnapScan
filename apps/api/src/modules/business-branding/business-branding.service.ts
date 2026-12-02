import type { BusinessBrandingDto } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError } from '../../core/errors/app-error';
import { resolveStorageUrl } from '../../integrations/storage/storage.service';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { MediaService } from '../media/media.service';
import { mapMediaAssetToDto } from '../media/media.types';
import { BusinessBrandingRepository } from './business-branding.repository';
import type { BusinessBrandingInput } from './business-branding.validation';

export function mapBrandingRecordToDto(
  record: NonNullable<Awaited<ReturnType<BusinessBrandingRepository['findByBusinessId']>>>,
): BusinessBrandingDto {
  return {
    id: record.id,
    primaryColor: record.primaryColor,
    secondaryColor: record.secondaryColor,
    accentColor: record.accentColor,
    appearanceMode: record.appearanceMode,
    logoAssetId: record.logoAssetId,
    coverAssetId: record.coverAssetId,
    logoAsset: record.logoAsset ? mapMediaAssetToDto(record.logoAsset, resolveStorageUrl) : null,
    coverAsset: record.coverAsset ? mapMediaAssetToDto(record.coverAsset, resolveStorageUrl) : null,
  };
}

export class BusinessBrandingService {
  constructor(
    private readonly repository = new BusinessBrandingRepository(),
    private readonly mediaService = new MediaService(),
  ) {}

  public async upsertBrandingInTransaction(
    businessId: string,
    input: BusinessBrandingInput,
    tx: PrismaDbClient,
  ): Promise<BusinessBrandingDto> {
    const existing = await this.repository.findByBusinessId(businessId, tx);

    const nextLogoAssetId =
      input.logoAssetId !== undefined ? input.logoAssetId : (existing?.logoAssetId ?? null);
    const nextCoverAssetId =
      input.coverAssetId !== undefined ? input.coverAssetId : (existing?.coverAssetId ?? null);

    if (nextLogoAssetId) {
      await this.mediaService.attachAssetToBusiness(
        {
          assetId: nextLogoAssetId,
          businessId,
          expectedPurpose: 'BUSINESS_LOGO',
        },
        tx,
      );
    }

    if (nextCoverAssetId) {
      await this.mediaService.attachAssetToBusiness(
        {
          assetId: nextCoverAssetId,
          businessId,
          expectedPurpose: 'BUSINESS_COVER',
        },
        tx,
      );
    }

    const saved = await this.repository.upsertForBusiness(
      businessId,
      {
        logoAssetId: nextLogoAssetId,
        coverAssetId: nextCoverAssetId,
        primaryColor: input.primaryColor,
        secondaryColor: input.secondaryColor,
        accentColor: input.accentColor,
        appearanceMode: input.appearanceMode,
      },
      tx,
    );

    return mapBrandingRecordToDto(saved);
  }

  public async updateBusinessBranding(params: {
    businessId: string;
    branding: BusinessBrandingInput;
    actorId: string;
    requestId: string;
  }): Promise<BusinessBrandingDto> {
    return prisma.$transaction(async (tx) => {
      const business = await tx.business.findUnique({
        where: { id: params.businessId },
        select: { id: true, archivedAt: true },
      });

      if (!business) {
        throw new NotFoundError('Business was not found');
      }
      if (business.archivedAt !== null) {
        throw new ConflictError('Archived businesses cannot be modified');
      }

      const updated = await this.upsertBrandingInTransaction(
        params.businessId,
        params.branding,
        tx,
      );

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: params.businessId,
          action: AUDIT_ACTIONS.BUSINESS_BRANDING_UPDATED,
          entityType: 'business_branding',
          entityId: updated.id,
          metadata: {
            primaryColor: updated.primaryColor,
            secondaryColor: updated.secondaryColor,
            accentColor: updated.accentColor,
            appearanceMode: updated.appearanceMode,
            hasLogo: Boolean(updated.logoAssetId),
            hasCover: Boolean(updated.coverAssetId),
          },
          requestId: params.requestId,
        },
        tx,
      );

      return updated;
    });
  }
}
