import type { SocialLinkDto } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { NotFoundError, ValidationError } from '../../core/errors/app-error';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import {
  assertAuthorizedMenuBusiness,
  assertBusinessNotArchived,
  type ActorBusinessContext,
} from '../menu-categories/menu-shared.utils';
import { SocialLinkRepository } from './social-link.repository';
import type { SocialLinkRecord } from './social-link.types';
import {
  createSocialLinkBodySchema,
  updateSocialLinkBodySchema,
  validatePlatformSafeUrl,
  type CreateSocialLinkInput,
  type UpdateSocialLinkInput,
} from './social-link.validation';

export function mapSocialLinkToDto(record: SocialLinkRecord): SocialLinkDto {
  return {
    id: record.id,
    businessId: record.businessId,
    platform: record.platform,
    label: record.label,
    url: record.url,
    sortOrder: record.sortOrder,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export class SocialLinkService {
  constructor(private readonly repository = new SocialLinkRepository()) {}

  public async listSocialLinks(
    ctx: ActorBusinessContext,
    options: { activeOnly?: boolean } = {},
  ): Promise<SocialLinkDto[]> {
    await assertAuthorizedMenuBusiness(ctx);
    const rows = await this.repository.findManyByBusiness(ctx.businessId, options);
    return rows.map(mapSocialLinkToDto);
  }

  public async createSocialLink(
    ctx: ActorBusinessContext,
    rawInput: CreateSocialLinkInput,
  ): Promise<SocialLinkDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = createSocialLinkBodySchema.parse(rawInput);
    const urlCheck = validatePlatformSafeUrl(input.url, input.platform);
    if (!urlCheck.valid) {
      throw new ValidationError(urlCheck.message, [{ field: 'url', message: urlCheck.message }]);
    }

    const created = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const sortOrder =
        input.sortOrder !== undefined
          ? input.sortOrder
          : (await this.repository.findMaxSortOrder(ctx.businessId, tx)) + 1;

      const row = await this.repository.create(
        {
          businessId: ctx.businessId,
          platform: input.platform,
          label: input.label,
          url: urlCheck.normalizedUrl,
          sortOrder,
          isActive: input.isActive,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.SOCIAL_LINK_CREATED,
          entityType: 'social_link',
          entityId: row.id,
          metadata: {
            after: {
              platform: row.platform,
              label: row.label,
              url: row.url,
              isActive: row.isActive,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapSocialLinkToDto(created);
  }

  public async updateSocialLink(
    ctx: ActorBusinessContext,
    linkId: string,
    rawInput: UpdateSocialLinkInput,
  ): Promise<SocialLinkDto> {
    await assertAuthorizedMenuBusiness(ctx);
    const input = updateSocialLinkBodySchema.parse(rawInput);

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const existing = await this.repository.findByIdForBusiness(ctx.businessId, linkId, tx);
      if (!existing) {
        throw new NotFoundError('Social link was not found for this business');
      }

      const nextPlatform = input.platform ?? existing.platform;
      const candidateUrl = input.url ?? existing.url;
      const urlCheck = validatePlatformSafeUrl(candidateUrl, nextPlatform);
      if (!urlCheck.valid) {
        throw new ValidationError(urlCheck.message, [{ field: 'url', message: urlCheck.message }]);
      }

      const row = await this.repository.update(
        existing.id,
        {
          platform: input.platform,
          label: input.label,
          url: input.url !== undefined ? urlCheck.normalizedUrl : undefined,
          sortOrder: input.sortOrder,
          isActive: input.isActive,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.SOCIAL_LINK_UPDATED,
          entityType: 'social_link',
          entityId: row.id,
          metadata: {
            before: {
              platform: existing.platform,
              label: existing.label,
              url: existing.url,
              isActive: existing.isActive,
            },
            after: {
              platform: row.platform,
              label: row.label,
              url: row.url,
              isActive: row.isActive,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return row;
    });

    return mapSocialLinkToDto(updated);
  }

  public async removeSocialLink(ctx: ActorBusinessContext, linkId: string): Promise<void> {
    await assertAuthorizedMenuBusiness(ctx);

    await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const existing = await this.repository.findByIdForBusiness(ctx.businessId, linkId, tx);
      if (!existing) {
        throw new NotFoundError('Social link was not found for this business');
      }

      await this.repository.delete(existing.id, tx);

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.SOCIAL_LINK_REMOVED,
          entityType: 'social_link',
          entityId: existing.id,
          metadata: {
            before: {
              platform: existing.platform,
              label: existing.label,
              url: existing.url,
            },
          },
          requestId: ctx.requestId,
        },
        tx,
      );
    });
  }

  public async reorderSocialLinks(
    ctx: ActorBusinessContext,
    orderedIds: string[],
  ): Promise<SocialLinkDto[]> {
    await assertAuthorizedMenuBusiness(ctx);

    const uniqueIds = new Set(orderedIds);
    if (uniqueIds.size !== orderedIds.length) {
      throw new ValidationError('Duplicate social link identifiers in reorder request', [
        { field: 'orderedIds', message: 'Each link ID may appear only once' },
      ]);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await assertBusinessNotArchived(ctx.businessId, tx);
      const existingLinks = await this.repository.findManyByBusiness(ctx.businessId, {}, tx);
      const map = new Map(existingLinks.map((l) => [l.id, l]));

      if (orderedIds.length !== existingLinks.length || orderedIds.some((id) => !map.has(id))) {
        throw new ValidationError(
          'Reorder payload must match all social links belonging to this business',
          [{ field: 'orderedIds', message: 'Social links mismatch business configuration' }],
        );
      }

      for (let i = 0; i < orderedIds.length; i += 1) {
        await tx.socialLink.update({
          where: { id: orderedIds[i]! },
          data: { sortOrder: i },
        });
      }

      await recordAuditEvent(
        {
          actorId: ctx.actorId,
          businessId: ctx.businessId,
          action: AUDIT_ACTIONS.SOCIAL_LINK_REORDERED,
          entityType: 'social_link',
          metadata: {
            before: existingLinks.map((l) => ({ id: l.id, sortOrder: l.sortOrder })),
            after: orderedIds.map((id, idx) => ({ id, sortOrder: idx })),
          },
          requestId: ctx.requestId,
        },
        tx,
      );

      return this.repository.findManyByBusiness(ctx.businessId, {}, tx);
    });

    return updated.map(mapSocialLinkToDto);
  }
}
