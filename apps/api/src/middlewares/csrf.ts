import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { getAllowedOrigins } from '../config/cors';
import { CsrfError } from '../core/errors/app-error';
import { AUTH_COOKIES } from '../core/security/cookies';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function safeCompareTokens(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractOrigin(req: Request): string | null {
  const originHeader = req.get('origin');
  if (originHeader) {
    return originHeader.replace(/\/$/, '');
  }

  const refererHeader = req.get('referer');
  if (refererHeader) {
    try {
      return new URL(refererHeader).origin.replace(/\/$/, '');
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Verifies Origin/Referer (when supplied by a browser) against the strict CORS allowlist.
 * Used on pre-auth state-changing routes such as /auth/login.
 */
export function verifyAllowedOriginMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const requestOrigin = extractOrigin(req);
  if (!requestOrigin) {
    next();
    return;
  }

  const allowedOrigins = new Set(getAllowedOrigins());
  if (!allowedOrigins.has(requestOrigin)) {
    next(new CsrfError('Cross-site request origin is not permitted'));
    return;
  }

  next();
}

/**
 * Enforces double-submit CSRF token validation + Origin allowlist check
 * for cookie-authenticated state-changing endpoints.
 */
export function csrfProtectionMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  const requestOrigin = extractOrigin(req);
  if (requestOrigin) {
    const allowedOrigins = new Set(getAllowedOrigins());
    if (!allowedOrigins.has(requestOrigin)) {
      next(new CsrfError('Cross-site request origin is not permitted'));
      return;
    }
  }

  const cookieToken = req.cookies?.[AUTH_COOKIES.CSRF_TOKEN];
  const headerToken = req.get('x-csrf-token');

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    !safeCompareTokens(cookieToken, headerToken)
  ) {
    next(new CsrfError('Invalid or missing CSRF token'));
    return;
  }

  next();
}
