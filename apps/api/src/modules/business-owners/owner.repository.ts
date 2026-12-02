import type { Prisma, UserStatus } from '@prisma/client';
import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const OWNER_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  mustChangePassword: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  memberships: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      businessId: true,
      createdAt: true,
      business: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          publicationStatus: true,
          archivedAt: true,
        },
      },
    },
  },
} as const;

export const AUDIT_LOG_SELECT = {
  id: true,
  actorId: true,
  businessId: true,
  action: true,
  entityType: true,
  entityId: true,
  metadata: true,
  requestId: true,
  createdAt: true,
  actor: {
    select: {
      fullName: true,
      email: true,
    },
  },
} as const;

export interface ListOwnersParams {
  page: number;
  limit: number;
  search?: string;
  status: 'ALL' | UserStatus;
  sortBy: 'createdAt' | 'fullName' | 'lastLoginAt';
  sortOrder: 'asc' | 'desc';
}

export class OwnerRepository {
  public async findManyPaginated(params: ListOwnersParams, db: PrismaDbClient = prisma) {
    const where: Prisma.UserWhereInput = {
      role: 'BUSINESS_OWNER',
      ...(params.status !== 'ALL' ? { status: params.status } : {}),
      ...(params.search
        ? {
            OR: [
              { fullName: { contains: params.search } },
              { email: { contains: params.search } },
              { phone: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      db.user.count({ where }),
      db.user.findMany({
        where,
        orderBy: { [params.sortBy]: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        select: OWNER_SELECT,
      }),
    ]);

    return { total, items };
  }

  public async findOwnerById(ownerId: string, db: PrismaDbClient = prisma) {
    return db.user.findUnique({
      where: { id: ownerId },
      select: OWNER_SELECT,
    });
  }

  public async findByEmail(email: string, db: PrismaDbClient = prisma) {
    return db.user.findUnique({
      where: { email },
      select: { id: true, role: true, email: true },
    });
  }

  public async createOwnerUser(
    data: {
      fullName: string;
      email: string;
      phone: string | null;
      passwordHash: string;
    },
    db: PrismaDbClient = prisma,
  ) {
    return db.user.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        passwordHash: data.passwordHash,
        role: 'BUSINESS_OWNER',
        status: 'ACTIVE',
        mustChangePassword: true,
      },
      select: OWNER_SELECT,
    });
  }

  public async updateOwnerProfile(
    ownerId: string,
    data: { fullName?: string; email?: string; phone?: string | null },
    db: PrismaDbClient = prisma,
  ) {
    return db.user.update({
      where: { id: ownerId },
      data,
      select: OWNER_SELECT,
    });
  }

  public async updateOwnerStatus(ownerId: string, status: UserStatus, db: PrismaDbClient = prisma) {
    return db.user.update({
      where: { id: ownerId },
      data: { status },
      select: OWNER_SELECT,
    });
  }

  public async resetPasswordAndForceChange(
    ownerId: string,
    passwordHash: string,
    now: Date,
    db: PrismaDbClient = prisma,
  ) {
    return db.user.update({
      where: { id: ownerId },
      data: {
        passwordHash,
        mustChangePassword: true,
        passwordChangedAt: now,
      },
      select: OWNER_SELECT,
    });
  }

  public async revokeAllActiveSessionsAndTokens(
    userId: string,
    now: Date,
    db: PrismaDbClient = prisma,
  ) {
    await Promise.all([
      db.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
      db.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }

  public async findOwnerAuditLogs(ownerId: string, db: PrismaDbClient = prisma) {
    return db.auditLog.findMany({
      where: {
        OR: [{ entityType: 'user', entityId: ownerId }, { actorId: ownerId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: AUDIT_LOG_SELECT,
    });
  }
}
