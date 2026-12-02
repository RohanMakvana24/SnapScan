import type {
  AdminAuditLogDto,
  BusinessOwnerMemberDto,
  CreateOwnerResponseData,
  OwnerDetailDto,
  OwnerSummaryDto,
  PaginatedOwnersResponseData,
  ResetOwnerPasswordResponseData,
  UserStatus,
} from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, NotFoundError } from '../../core/errors/app-error';
import { generateTemporaryPassword, hashPassword } from '../../core/security/password';
import type { PrismaDbClient } from '../audit/audit.repository';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { AUDIT_LOG_SELECT, OwnerRepository } from './owner.repository';
import type { AssignBusinessOwnerInput, ListOwnersQuery } from './owner.validation';

type OwnerRecord = NonNullable<Awaited<ReturnType<OwnerRepository['findOwnerById']>>>;

export function mapAuditLogRecordToDto(row: {
  id: string;
  actorId: string | null;
  businessId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  requestId: string;
  createdAt: Date;
  actor: { fullName: string; email: string } | null;
}): AdminAuditLogDto {
  return {
    id: row.id,
    actorId: row.actorId,
    actorName: row.actor?.fullName ?? null,
    actorEmail: row.actor?.email ?? null,
    businessId: row.businessId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    metadata:
      row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {},
    requestId: row.requestId,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapOwnerRecordToSummary(record: OwnerRecord): OwnerSummaryDto {
  return {
    id: record.id,
    fullName: record.fullName,
    email: record.email,
    phone: record.phone,
    status: record.status,
    mustChangePassword: record.mustChangePassword,
    lastLoginAt: record.lastLoginAt ? record.lastLoginAt.toISOString() : null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    businesses: record.memberships.map((m) => ({
      membershipId: m.id,
      businessId: m.business.id,
      name: m.business.name,
      slug: m.business.slug,
      status: m.business.status,
      publicationStatus: m.business.publicationStatus,
      archivedAt: m.business.archivedAt ? m.business.archivedAt.toISOString() : null,
    })),
  };
}

export class OwnerService {
  constructor(private readonly repository = new OwnerRepository()) {}

  public async listOwners(query: ListOwnersQuery): Promise<PaginatedOwnersResponseData> {
    const { total, items } = await this.repository.findManyPaginated(query);
    return {
      items: items.map(mapOwnerRecordToSummary),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  public async getOwnerDetail(ownerId: string): Promise<OwnerDetailDto> {
    const owner = await this.repository.findOwnerById(ownerId);
    if (!owner || owner.role !== 'BUSINESS_OWNER') {
      throw new NotFoundError('Business owner was not found');
    }

    const logs = await this.repository.findOwnerAuditLogs(ownerId);
    return {
      ...mapOwnerRecordToSummary(owner),
      recentAuditLogs: logs.map(mapAuditLogRecordToDto),
    };
  }

  public async createOwner(params: {
    fullName: string;
    email: string;
    phone: string | null;
    actorId: string;
    requestId: string;
  }): Promise<CreateOwnerResponseData> {
    const existing = await this.repository.findByEmail(params.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const temporaryPassword = generateTemporaryPassword(16);
    const passwordHash = await hashPassword(temporaryPassword);

    const created = await prisma.$transaction(async (tx) => {
      const owner = await this.repository.createOwnerUser(
        {
          fullName: params.fullName,
          email: params.email,
          phone: params.phone,
          passwordHash,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: params.actorId,
          action: AUDIT_ACTIONS.OWNER_CREATED,
          entityType: 'user',
          entityId: owner.id,
          metadata: {
            email: owner.email,
            role: 'BUSINESS_OWNER',
            mustChangePassword: true,
          },
          requestId: params.requestId,
        },
        tx,
      );

      return owner;
    });

    return {
      owner: mapOwnerRecordToSummary(created),
      generatedTemporaryPassword: temporaryPassword,
    };
  }

  public async updateOwner(params: {
    ownerId: string;
    fullName?: string;
    email?: string;
    phone?: string | null;
    actorId: string;
    requestId: string;
  }): Promise<OwnerSummaryDto> {
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findOwnerById(params.ownerId, tx);
      if (!existing || existing.role !== 'BUSINESS_OWNER') {
        throw new NotFoundError('Business owner was not found');
      }

      if (params.email && params.email !== existing.email) {
        const collision = await this.repository.findByEmail(params.email, tx);
        if (collision && collision.id !== params.ownerId) {
          throw new ConflictError('An account with this email already exists');
        }
      }

      const updated = await this.repository.updateOwnerProfile(
        params.ownerId,
        {
          fullName: params.fullName,
          email: params.email,
          phone: params.phone,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: params.actorId,
          action: AUDIT_ACTIONS.OWNER_UPDATED,
          entityType: 'user',
          entityId: updated.id,
          metadata: {
            updatedFields: Object.keys({
              ...(params.fullName !== undefined ? { fullName: true } : {}),
              ...(params.email !== undefined ? { email: true } : {}),
              ...(params.phone !== undefined ? { phone: true } : {}),
            }),
          },
          requestId: params.requestId,
        },
        tx,
      );

      return mapOwnerRecordToSummary(updated);
    });
  }

  public async updateOwnerStatus(params: {
    ownerId: string;
    status: UserStatus;
    reason?: string;
    actorId: string;
    requestId: string;
  }): Promise<OwnerSummaryDto> {
    const now = new Date();
    return prisma.$transaction(async (tx) => {
      const existing = await this.repository.findOwnerById(params.ownerId, tx);
      if (!existing || existing.role !== 'BUSINESS_OWNER') {
        throw new NotFoundError('Business owner was not found');
      }

      const updated = await this.repository.updateOwnerStatus(params.ownerId, params.status, tx);

      if (params.status === 'INACTIVE' || params.status === 'SUSPENDED') {
        await this.repository.revokeAllActiveSessionsAndTokens(params.ownerId, now, tx);
      }

      await recordAuditEvent(
        {
          actorId: params.actorId,
          action: AUDIT_ACTIONS.OWNER_STATUS_CHANGED,
          entityType: 'user',
          entityId: updated.id,
          metadata: {
            previousStatus: existing.status,
            newStatus: params.status,
            reason: params.reason ?? null,
            sessionsRevoked: params.status !== 'ACTIVE',
          },
          requestId: params.requestId,
        },
        tx,
      );

      return mapOwnerRecordToSummary(updated);
    });
  }

  public async resetOwnerPassword(params: {
    ownerId: string;
    actorId: string;
    requestId: string;
  }): Promise<ResetOwnerPasswordResponseData> {
    const temporaryPassword = generateTemporaryPassword(16);
    const passwordHash = await hashPassword(temporaryPassword);
    const now = new Date();

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await this.repository.findOwnerById(params.ownerId, tx);
      if (!existing || existing.role !== 'BUSINESS_OWNER') {
        throw new NotFoundError('Business owner was not found');
      }

      const saved = await this.repository.resetPasswordAndForceChange(
        params.ownerId,
        passwordHash,
        now,
        tx,
      );
      await this.repository.revokeAllActiveSessionsAndTokens(params.ownerId, now, tx);

      await recordAuditEvent(
        {
          actorId: params.actorId,
          action: AUDIT_ACTIONS.OWNER_PASSWORD_RESET,
          entityType: 'user',
          entityId: saved.id,
          metadata: {
            email: saved.email,
            mustChangePassword: true,
            sessionsRevoked: true,
          },
          requestId: params.requestId,
        },
        tx,
      );

      return saved;
    });

    return {
      ownerId: updated.id,
      email: updated.email,
      generatedTemporaryPassword: temporaryPassword,
    };
  }

  public async resolveAndAssignOwnerInTransaction(
    params: {
      businessId: string;
      input: AssignBusinessOwnerInput;
      actorId: string;
      requestId: string;
    },
    tx: PrismaDbClient,
  ): Promise<{
    member: BusinessOwnerMemberDto;
    ownerCreated: boolean;
    generatedTemporaryPassword?: string;
  }> {
    let targetUserId: string;
    let ownerCreated = false;
    let generatedTemporaryPassword: string | undefined;

    if (params.input.mode === 'existing') {
      const candidate = await this.repository.findOwnerById(params.input.userId, tx);
      if (!candidate) {
        throw new NotFoundError('Selected owner account was not found');
      }
      if (candidate.role !== 'BUSINESS_OWNER') {
        throw new ConflictError('Only Business Owner accounts can be assigned to a business');
      }
      targetUserId = candidate.id;
    } else {
      const collision = await this.repository.findByEmail(params.input.email, tx);
      if (collision) {
        throw new ConflictError('An account with this email already exists');
      }

      const tempPassword = generateTemporaryPassword(16);
      const passwordHash = await hashPassword(tempPassword);
      const created = await this.repository.createOwnerUser(
        {
          fullName: params.input.fullName,
          email: params.input.email,
          phone: params.input.phone ?? null,
          passwordHash,
        },
        tx,
      );

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: params.businessId,
          action: AUDIT_ACTIONS.OWNER_CREATED,
          entityType: 'user',
          entityId: created.id,
          metadata: {
            email: created.email,
            role: 'BUSINESS_OWNER',
            createdDuringBusinessFlow: true,
          },
          requestId: params.requestId,
        },
        tx,
      );

      targetUserId = created.id;
      ownerCreated = true;
      generatedTemporaryPassword = tempPassword;
    }

    const existingMembership = await tx.businessMember.findUnique({
      where: {
        businessId_userId: {
          businessId: params.businessId,
          userId: targetUserId,
        },
      },
      select: { id: true },
    });

    if (existingMembership) {
      throw new ConflictError('This business owner is already assigned to this business');
    }

    const membership = await tx.businessMember.create({
      data: {
        businessId: params.businessId,
        userId: targetUserId,
      },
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
    });

    await recordAuditEvent(
      {
        actorId: params.actorId,
        businessId: params.businessId,
        action: AUDIT_ACTIONS.OWNER_ASSIGNED,
        entityType: 'business_member',
        entityId: membership.id,
        metadata: {
          ownerId: membership.user.id,
          ownerEmail: membership.user.email,
        },
        requestId: params.requestId,
      },
      tx,
    );

    return {
      member: {
        membershipId: membership.id,
        userId: membership.user.id,
        fullName: membership.user.fullName,
        email: membership.user.email,
        phone: membership.user.phone,
        status: membership.user.status,
        mustChangePassword: membership.user.mustChangePassword,
        lastLoginAt: membership.user.lastLoginAt ? membership.user.lastLoginAt.toISOString() : null,
        assignedAt: membership.createdAt.toISOString(),
      },
      ownerCreated,
      ...(generatedTemporaryPassword ? { generatedTemporaryPassword } : {}),
    };
  }

  public async assignOwnerToBusiness(params: {
    businessId: string;
    input: AssignBusinessOwnerInput;
    actorId: string;
    requestId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const business = await tx.business.findUnique({
        where: { id: params.businessId },
        select: { id: true, archivedAt: true },
      });
      if (!business) {
        throw new NotFoundError('Business was not found');
      }
      if (business.archivedAt !== null) {
        throw new ConflictError('Cannot assign owners to an archived business');
      }

      return this.resolveAndAssignOwnerInTransaction(params, tx);
    });
  }

  public async removeOwnerFromBusiness(params: {
    businessId: string;
    ownerId: string;
    actorId: string;
    requestId: string;
  }): Promise<void> {
    await prisma.$transaction(async (tx) => {
      const business = await tx.business.findUnique({
        where: { id: params.businessId },
        select: { id: true, status: true, archivedAt: true },
      });
      if (!business) {
        throw new NotFoundError('Business was not found');
      }
      if (business.archivedAt !== null) {
        throw new ConflictError('Cannot modify owners of an archived business');
      }

      const membership = await tx.businessMember.findUnique({
        where: {
          businessId_userId: {
            businessId: params.businessId,
            userId: params.ownerId,
          },
        },
        select: {
          id: true,
          user: { select: { email: true } },
        },
      });
      if (!membership) {
        throw new NotFoundError('Business owner assignment was not found');
      }

      const currentOwnerCount = await tx.businessMember.count({
        where: { businessId: params.businessId },
      });

      if (business.status === 'ACTIVE' && currentOwnerCount <= 1) {
        throw new ConflictError(
          'Cannot remove the last owner of an active business. Assign another owner first.',
        );
      }

      await tx.businessMember.delete({
        where: { id: membership.id },
      });

      await recordAuditEvent(
        {
          actorId: params.actorId,
          businessId: params.businessId,
          action: AUDIT_ACTIONS.OWNER_REMOVED,
          entityType: 'business_member',
          entityId: membership.id,
          metadata: {
            ownerId: params.ownerId,
            ownerEmail: membership.user.email,
          },
          requestId: params.requestId,
        },
        tx,
      );
    });
  }
}

export { AUDIT_LOG_SELECT };
