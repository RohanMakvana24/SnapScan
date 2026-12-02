import { prisma } from '../../core/database/prisma';
import type { PrismaDbClient } from '../audit/audit.repository';

export const USER_SAFE_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  mustChangePassword: true,
  passwordChangedAt: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  memberships: {
    where: {
      business: {
        archivedAt: null,
      },
    },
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
        },
      },
    },
  },
} as const;

export class AuthRepository {
  public async findUserForLoginByEmail(email: string) {
    return prisma.user.findUnique({
      where: { email },
      select: {
        ...USER_SAFE_SELECT,
        passwordHash: true,
      },
    });
  }

  public async findSafeUserById(userId: string, db: PrismaDbClient = prisma) {
    return db.user.findUnique({
      where: { id: userId },
      select: USER_SAFE_SELECT,
    });
  }

  public async findUserPasswordHashById(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        passwordHash: true,
        status: true,
      },
    });
  }

  public async listActiveSessions(userId: string, now: Date) {
    return prisma.userSession.findMany({
      where: {
        userId,
        revokedAt: null,
        expiresAt: { gt: now },
      },
      orderBy: { lastActiveAt: 'desc' },
      select: {
        id: true,
        deviceName: true,
        userAgent: true,
        ipAddress: true,
        lastActiveAt: true,
        expiresAt: true,
        createdAt: true,
      },
    });
  }

  public async findSessionById(sessionId: string) {
    return prisma.userSession.findUnique({
      where: { id: sessionId },
      select: {
        id: true,
        userId: true,
        revokedAt: true,
      },
    });
  }
}
