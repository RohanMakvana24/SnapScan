import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '@snapscan/shared';
import { prisma } from '../core/database/prisma';
import {
  ForbiddenError,
  PasswordChangeRequiredError,
  UnauthorizedError,
} from '../core/errors/app-error';
import { AUTH_COOKIES } from '../core/security/cookies';
import { verifyAccessToken } from '../core/security/tokens';
import { resolveAuthorizedBusiness } from '../core/tenant/tenant-access';
import { recordAuditEvent } from '../modules/audit/audit.service';
import { AUDIT_ACTIONS } from '../modules/audit/audit.types';

function extractAccessToken(req: Request): string | null {
  const cookieToken = req.cookies?.[AUTH_COOKIES.ACCESS_TOKEN];
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    return bearer.length > 0 ? bearer : null;
  }

  return null;
}

async function authenticateRequest(
  req: Request,
  options: { enforcePasswordChangeCompleted: boolean },
): Promise<void> {
  const token = extractAccessToken(req);
  if (!token) {
    throw new UnauthorizedError('Authentication required');
  }

  const claims = verifyAccessToken(token);
  const now = new Date();

  const session = await prisma.userSession.findUnique({
    where: { id: claims.sid },
    select: {
      id: true,
      userId: true,
      revokedAt: true,
      expiresAt: true,
      user: {
        select: {
          id: true,
          role: true,
          status: true,
          mustChangePassword: true,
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
        },
      },
    },
  });

  if (
    !session ||
    session.userId !== claims.sub ||
    session.revokedAt !== null ||
    session.expiresAt <= now
  ) {
    throw new UnauthorizedError('Session is invalid or has expired');
  }

  if (session.user.status !== 'ACTIVE') {
    await recordAuditEvent({
      actorId: session.user.id,
      action: AUDIT_ACTIONS.AUTH_ACCESS_DENIED,
      entityType: 'user',
      entityId: session.user.id,
      metadata: { reason: 'USER_NOT_ACTIVE', status: session.user.status, path: req.originalUrl },
      requestId: req.requestId,
    });
    throw new ForbiddenError('Account is inactive or suspended');
  }

  // Update session activity timestamp non-destructively (best-effort).
  void prisma.userSession
    .update({
      where: { id: session.id },
      data: { lastActiveAt: now },
    })
    .catch(() => {});

  req.auth = {
    userId: session.user.id,
    sessionId: session.id,
    role: session.user.role,
    status: session.user.status,
    mustChangePassword: session.user.mustChangePassword,
    businesses: session.user.memberships.map((m) => ({
      id: m.id,
      businessId: m.business.id,
      businessName: m.business.name,
      businessSlug: m.business.slug,
      businessStatus: m.business.status,
      createdAt: m.createdAt.toISOString(),
    })),
  };

  if (options.enforcePasswordChangeCompleted && session.user.mustChangePassword) {
    throw new PasswordChangeRequiredError();
  }
}

export const authenticate: RequestHandler = (req, _res, next) => {
  authenticateRequest(req, { enforcePasswordChangeCompleted: true })
    .then(() => next())
    .catch(next);
};

export const authenticateAllowPasswordChange: RequestHandler = (req, _res, next) => {
  authenticateRequest(req, { enforcePasswordChangeCompleted: false })
    .then(() => next())
    .catch(next);
};

export const optionalAuthenticate: RequestHandler = (req, _res, next) => {
  if (!extractAccessToken(req)) {
    next();
    return;
  }

  authenticateRequest(req, { enforcePasswordChangeCompleted: false })
    .then(() => next())
    .catch(() => next());
};

export const requirePasswordChangeCompleted: RequestHandler = (req, _res, next) => {
  if (!req.auth) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }
  if (req.auth.mustChangePassword) {
    next(new PasswordChangeRequiredError());
    return;
  }
  next();
};

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      recordAuditEvent({
        actorId: req.auth.userId,
        action: AUDIT_ACTIONS.AUTH_ACCESS_DENIED,
        entityType: 'route',
        metadata: {
          requiredRoles: allowedRoles,
          actorRole: req.auth.role,
          path: req.originalUrl,
        },
        requestId: req.requestId,
      })
        .catch(() => {})
        .finally(() => {
          next(new ForbiddenError('Insufficient permissions'));
        });
      return;
    }
    next();
  };
}

export const requireSuperAdmin: RequestHandler = requireRole('SUPER_ADMIN');

export const requireBusinessOwner: RequestHandler = requireRole('BUSINESS_OWNER');

export interface BusinessAccessMiddlewareOptions {
  paramName?: string;
  allowSuperAdmin?: boolean;
  requireActive?: boolean;
}

export function requireBusinessAccess(
  options: BusinessAccessMiddlewareOptions = {},
): RequestHandler {
  const paramName = options.paramName ?? 'businessId';

  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    const rawBusinessId = req.params[paramName];
    const businessId = Array.isArray(rawBusinessId) ? rawBusinessId[0] : rawBusinessId;

    if (!businessId) {
      next(new ForbiddenError('Target business context is required'));
      return;
    }

    resolveAuthorizedBusiness({
      actorId: req.auth.userId,
      actorRole: req.auth.role,
      businessId,
      allowSuperAdmin: options.allowSuperAdmin ?? true,
      requireActive: options.requireActive ?? false,
    })
      .then((business) => {
        req.business = business;
        next();
      })
      .catch(async (error) => {
        if (error instanceof ForbiddenError && req.auth) {
          await recordAuditEvent({
            actorId: req.auth.userId,
            businessId: null,
            action: AUDIT_ACTIONS.AUTH_ACCESS_DENIED,
            entityType: 'business',
            entityId: businessId,
            metadata: { reason: error.message, path: req.originalUrl },
            requestId: req.requestId,
          }).catch(() => {});
        }
        next(error);
      });
  };
}

export const requireActiveBusiness: RequestHandler = (req, _res, next) => {
  if (!req.business) {
    next(new ForbiddenError('Resolved business context is required'));
    return;
  }
  if (req.business.status !== 'ACTIVE') {
    next(new ForbiddenError('Business is inactive or suspended'));
    return;
  }
  next();
};
