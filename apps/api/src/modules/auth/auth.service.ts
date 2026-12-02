import crypto from 'node:crypto';
import type { AuthSessionSummary, AuthUser } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ForbiddenError, NotFoundError, UnauthorizedError } from '../../core/errors/app-error';
import { getRefreshTokenTtlMs } from '../../core/security/cookies';
import { hashPassword, verifyDummyPassword, verifyPassword } from '../../core/security/password';
import {
  generateCsrfToken,
  generateOpaqueToken,
  hashOpaqueToken,
  signAccessToken,
} from '../../core/security/tokens';
import { recordAuditEvent } from '../audit/audit.service';
import { AUDIT_ACTIONS } from '../audit/audit.types';
import { AuthRepository, USER_SAFE_SELECT } from './auth.repository';
import type { ChangePasswordInput, LoginInput, LoginResult, RefreshResult } from './auth.types';

function summarizeDeviceName(userAgent: string): string {
  const ua = userAgent.toLowerCase();
  let browser = 'Unknown browser';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('chrome/') && !ua.includes('edg/')) browser = 'Chrome';
  else if (ua.includes('firefox/')) browser = 'Firefox';
  else if (ua.includes('safari/') && !ua.includes('chrome/')) browser = 'Safari';
  else if (ua.includes('curl/') || ua.includes('node') || ua.includes('supertest')) {
    browser = 'API Client';
  }

  let os = 'Unknown OS';
  if (ua.includes('iphone') || ua.includes('ipad')) os = 'iOS';
  else if (ua.includes('android')) os = 'Android';
  else if (ua.includes('mac os x') || ua.includes('macintosh')) os = 'macOS';
  else if (ua.includes('windows')) os = 'Windows';
  else if (ua.includes('linux')) os = 'Linux';

  return `${browser} on ${os}`;
}

type DbSafeUser = NonNullable<Awaited<ReturnType<AuthRepository['findSafeUserById']>>>;

function toAuthUser(user: DbSafeUser): AuthUser {
  return {
    id: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    mustChangePassword: user.mustChangePassword,
    passwordChangedAt: user.passwordChangedAt ? user.passwordChangedAt.toISOString() : null,
    lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    businesses: user.memberships.map((m) => ({
      id: m.id,
      businessId: m.business.id,
      businessName: m.business.name,
      businessSlug: m.business.slug,
      businessStatus: m.business.status,
      createdAt: m.createdAt.toISOString(),
    })),
  };
}

export class AuthService {
  constructor(private readonly repository = new AuthRepository()) {}

  public async login(input: LoginInput): Promise<LoginResult> {
    const userRecord = await this.repository.findUserForLoginByEmail(input.email);

    if (!userRecord) {
      await verifyDummyPassword(input.password);
      await recordAuditEvent({
        actorId: null,
        action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
        entityType: 'user',
        metadata: { reason: 'USER_NOT_FOUND' },
        requestId: input.requestId,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = await verifyPassword(userRecord.passwordHash, input.password);
    if (!passwordMatches) {
      await recordAuditEvent({
        actorId: userRecord.id,
        action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
        entityType: 'user',
        entityId: userRecord.id,
        metadata: { reason: 'INVALID_PASSWORD' },
        requestId: input.requestId,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    if (userRecord.status !== 'ACTIVE') {
      await recordAuditEvent({
        actorId: userRecord.id,
        action: AUDIT_ACTIONS.AUTH_LOGIN_FAILED,
        entityType: 'user',
        entityId: userRecord.id,
        metadata: { reason: `ACCOUNT_${userRecord.status}` },
        requestId: input.requestId,
      });
      throw new UnauthorizedError('Invalid email or password');
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + getRefreshTokenTtlMs());
    const rawRefreshToken = generateOpaqueToken();
    const refreshTokenHash = hashOpaqueToken(rawRefreshToken);
    const tokenFamilyId = crypto.randomUUID();
    const userAgent = (input.userAgent || 'Unknown').slice(0, 512);
    const deviceName = summarizeDeviceName(userAgent);

    const { session, updatedUser } = await prisma.$transaction(async (tx) => {
      const createdSession = await tx.userSession.create({
        data: {
          userId: userRecord.id,
          deviceName,
          userAgent,
          ipAddress: input.ipAddress ? input.ipAddress.slice(0, 45) : null,
          lastActiveAt: now,
          expiresAt,
        },
        select: { id: true },
      });

      await tx.refreshToken.create({
        data: {
          userId: userRecord.id,
          sessionId: createdSession.id,
          tokenFamilyId,
          tokenHash: refreshTokenHash,
          expiresAt,
        },
      });

      const userAfterUpdate = await tx.user.update({
        where: { id: userRecord.id },
        data: { lastLoginAt: now },
        select: USER_SAFE_SELECT,
      });

      await recordAuditEvent(
        {
          actorId: userRecord.id,
          action: AUDIT_ACTIONS.AUTH_LOGIN_SUCCESS,
          entityType: 'user_session',
          entityId: createdSession.id,
          metadata: { role: userRecord.role, deviceName },
          requestId: input.requestId,
        },
        tx,
      );

      return { session: createdSession, updatedUser: userAfterUpdate };
    });

    const accessToken = signAccessToken({
      userId: updatedUser.id,
      role: updatedUser.role,
      sessionId: session.id,
    });
    const csrfToken = generateCsrfToken();

    return {
      user: toAuthUser(updatedUser),
      tokens: {
        accessToken,
        refreshToken: rawRefreshToken,
        csrfToken,
      },
    };
  }

  public async refresh(rawRefreshToken: string, requestId: string): Promise<RefreshResult> {
    if (!rawRefreshToken) {
      throw new UnauthorizedError('Refresh token is missing');
    }

    const tokenHash = hashOpaqueToken(rawRefreshToken);
    const now = new Date();
    const newRawRefreshToken = generateOpaqueToken();
    const newRefreshTokenHash = hashOpaqueToken(newRawRefreshToken);
    const newTokenId = crypto.randomUUID();

    type TxOutcome =
      | { status: 'NOT_FOUND' }
      | { status: 'REUSED'; userId: string; sessionId: string }
      | { status: 'CONCURRENT_ALREADY_ROTATED' }
      | { status: 'EXPIRED_OR_INACTIVE' }
      | { status: 'OK'; userId: string; role: 'SUPER_ADMIN' | 'BUSINESS_OWNER'; sessionId: string };

    const outcome = await prisma.$transaction<TxOutcome>(async (tx) => {
      const existing = await tx.refreshToken.findUnique({
        where: { tokenHash },
        select: {
          id: true,
          userId: true,
          sessionId: true,
          tokenFamilyId: true,
          expiresAt: true,
          revokedAt: true,
          replacedByTokenId: true,
          user: {
            select: {
              id: true,
              role: true,
              status: true,
            },
          },
          session: {
            select: {
              id: true,
              revokedAt: true,
              expiresAt: true,
            },
          },
        },
      });

      if (!existing) {
        return { status: 'NOT_FOUND' };
      }

      if (existing.revokedAt !== null) {
        // Reuse of a revoked or already-rotated refresh token compromises the token family.
        await tx.refreshToken.updateMany({
          where: { tokenFamilyId: existing.tokenFamilyId, revokedAt: null },
          data: { revokedAt: now },
        });
        await tx.userSession.updateMany({
          where: { id: existing.sessionId, revokedAt: null },
          data: { revokedAt: now },
        });
        await recordAuditEvent(
          {
            actorId: existing.userId,
            action: AUDIT_ACTIONS.AUTH_TOKEN_REUSE_DETECTED,
            entityType: 'refresh_token',
            entityId: existing.id,
            metadata: { tokenFamilyId: existing.tokenFamilyId, sessionId: existing.sessionId },
            requestId,
          },
          tx,
        );
        return { status: 'REUSED', userId: existing.userId, sessionId: existing.sessionId };
      }

      if (
        existing.expiresAt <= now ||
        existing.session.revokedAt !== null ||
        existing.session.expiresAt <= now ||
        existing.user.status !== 'ACTIVE'
      ) {
        await tx.refreshToken.updateMany({
          where: { id: existing.id, revokedAt: null },
          data: { revokedAt: now },
        });
        return { status: 'EXPIRED_OR_INACTIVE' };
      }

      // Atomic compare-and-swap ensures only one concurrent refresh can rotate this token.
      const swapResult = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: {
          revokedAt: now,
          replacedByTokenId: newTokenId,
        },
      });

      if (swapResult.count === 0) {
        return { status: 'CONCURRENT_ALREADY_ROTATED' };
      }

      const newExpiresAt = new Date(now.getTime() + getRefreshTokenTtlMs());

      await tx.refreshToken.create({
        data: {
          id: newTokenId,
          userId: existing.userId,
          sessionId: existing.sessionId,
          tokenFamilyId: existing.tokenFamilyId,
          tokenHash: newRefreshTokenHash,
          expiresAt: newExpiresAt,
        },
      });

      await tx.userSession.update({
        where: { id: existing.sessionId },
        data: {
          lastActiveAt: now,
          expiresAt: newExpiresAt,
        },
      });

      await recordAuditEvent(
        {
          actorId: existing.userId,
          action: AUDIT_ACTIONS.AUTH_TOKEN_REFRESH,
          entityType: 'user_session',
          entityId: existing.sessionId,
          metadata: { tokenFamilyId: existing.tokenFamilyId },
          requestId,
        },
        tx,
      );

      return {
        status: 'OK',
        userId: existing.user.id,
        role: existing.user.role,
        sessionId: existing.sessionId,
      };
    });

    if (outcome.status === 'REUSED') {
      throw new UnauthorizedError('Refresh token reuse detected. Session revoked.');
    }

    if (outcome.status !== 'OK') {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    const accessToken = signAccessToken({
      userId: outcome.userId,
      role: outcome.role,
      sessionId: outcome.sessionId,
    });
    const csrfToken = generateCsrfToken();

    return {
      tokens: {
        accessToken,
        refreshToken: newRawRefreshToken,
        csrfToken,
      },
    };
  }

  public async logout(userId: string, sessionId: string, requestId: string): Promise<void> {
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.userSession.updateMany({
        where: { id: sessionId, userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.refreshToken.updateMany({
        where: { sessionId, userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await recordAuditEvent(
        {
          actorId: userId,
          action: AUDIT_ACTIONS.AUTH_LOGOUT,
          entityType: 'user_session',
          entityId: sessionId,
          metadata: {},
          requestId,
        },
        tx,
      );
    });
  }

  public async logoutAll(userId: string, requestId: string): Promise<void> {
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await recordAuditEvent(
        {
          actorId: userId,
          action: AUDIT_ACTIONS.AUTH_LOGOUT_ALL,
          entityType: 'user',
          entityId: userId,
          metadata: {},
          requestId,
        },
        tx,
      );
    });
  }

  public async getCurrentUser(userId: string): Promise<AuthUser> {
    const user = await this.repository.findSafeUserById(userId);
    if (!user) {
      throw new UnauthorizedError('User not found');
    }
    return toAuthUser(user);
  }

  public async changePassword(input: ChangePasswordInput): Promise<void> {
    const user = await this.repository.findUserPasswordHashById(input.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedError('Authentication required');
    }

    const currentMatches = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!currentMatches) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    const newHash = await hashPassword(input.newPassword);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: input.userId },
        data: {
          passwordHash: newHash,
          passwordChangedAt: now,
          mustChangePassword: false,
        },
      });

      // Revoke all active sessions & refresh tokens so fresh login is required.
      await tx.userSession.updateMany({
        where: { userId: input.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.refreshToken.updateMany({
        where: { userId: input.userId, revokedAt: null },
        data: { revokedAt: now },
      });

      await recordAuditEvent(
        {
          actorId: input.userId,
          action: AUDIT_ACTIONS.AUTH_PASSWORD_CHANGED,
          entityType: 'user',
          entityId: input.userId,
          metadata: { triggeredBySessionId: input.sessionId },
          requestId: input.requestId,
        },
        tx,
      );
    });
  }

  public async listSessions(
    userId: string,
    currentSessionId: string,
  ): Promise<AuthSessionSummary[]> {
    const sessions = await this.repository.listActiveSessions(userId, new Date());
    return sessions.map((session) => ({
      id: session.id,
      deviceName: session.deviceName,
      userAgent: session.userAgent,
      ipAddress: session.ipAddress,
      lastActiveAt: session.lastActiveAt.toISOString(),
      expiresAt: session.expiresAt.toISOString(),
      createdAt: session.createdAt.toISOString(),
      isCurrent: session.id === currentSessionId,
    }));
  }

  public async revokeSession(params: {
    actorUserId: string;
    currentSessionId: string;
    targetSessionId: string;
    requestId: string;
  }): Promise<{ revokedCurrentSession: boolean }> {
    const target = await this.repository.findSessionById(params.targetSessionId);
    if (!target) {
      throw new NotFoundError('Session not found');
    }

    if (target.userId !== params.actorUserId) {
      await recordAuditEvent({
        actorId: params.actorUserId,
        action: AUDIT_ACTIONS.AUTH_ACCESS_DENIED,
        entityType: 'user_session',
        entityId: params.targetSessionId,
        metadata: { reason: 'CROSS_USER_SESSION_REVOKE_ATTEMPT' },
        requestId: params.requestId,
      });
      throw new ForbiddenError('Cannot revoke another user session');
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.userSession.updateMany({
        where: { id: params.targetSessionId, userId: params.actorUserId, revokedAt: null },
        data: { revokedAt: now },
      });

      await tx.refreshToken.updateMany({
        where: { sessionId: params.targetSessionId, userId: params.actorUserId, revokedAt: null },
        data: { revokedAt: now },
      });

      await recordAuditEvent(
        {
          actorId: params.actorUserId,
          action: AUDIT_ACTIONS.AUTH_SESSION_REVOKED,
          entityType: 'user_session',
          entityId: params.targetSessionId,
          metadata: { selfRevoked: params.targetSessionId === params.currentSessionId },
          requestId: params.requestId,
        },
        tx,
      );
    });

    return {
      revokedCurrentSession: params.targetSessionId === params.currentSessionId,
    };
  }
}
