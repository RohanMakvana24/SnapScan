import crypto from 'node:crypto';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { UserRole } from '@snapscan/shared';
import { getEnv } from '../../config/env';
import { TokenExpiredError, UnauthorizedError } from '../errors/app-error';

export interface AccessTokenClaims {
  sub: string;
  role: UserRole;
  sid: string;
  iss: string;
  aud: string;
  exp: number;
  iat: number;
}

export function signAccessToken(params: {
  userId: string;
  role: UserRole;
  sessionId: string;
}): string {
  const env = getEnv();

  return jwt.sign(
    {
      role: params.role,
      sid: params.sessionId,
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      subject: params.userId,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
    },
  );
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const env = getEnv();

  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });

    if (typeof decoded === 'string') {
      throw new UnauthorizedError('Invalid access token');
    }

    const payload = decoded as JwtPayload & { role?: unknown; sid?: unknown };
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      (payload.role !== 'SUPER_ADMIN' && payload.role !== 'BUSINESS_OWNER') ||
      typeof payload.exp !== 'number' ||
      typeof payload.iat !== 'number' ||
      typeof payload.iss !== 'string' ||
      typeof payload.aud !== 'string'
    ) {
      throw new UnauthorizedError('Invalid access token claims');
    }

    return {
      sub: payload.sub,
      role: payload.role,
      sid: payload.sid,
      iss: payload.iss,
      aud: payload.aud,
      exp: payload.exp,
      iat: payload.iat,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    if (error instanceof jwt.TokenExpiredError) {
      throw new TokenExpiredError('Access token has expired');
    }
    throw new UnauthorizedError('Invalid access token');
  }
}

export function generateOpaqueToken(byteLength = 48): string {
  return crypto.randomBytes(byteLength).toString('base64url');
}

export function hashOpaqueToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function generateCsrfToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function parseDurationToMs(duration: string): number {
  const match = /^(\d+)(s|m|h|d)$/.exec(duration.trim());
  if (!match) {
    return 15 * 60 * 1000;
  }
  const amount = Number(match[1]);
  const unit = match[2];
  switch (unit) {
    case 's':
      return amount * 1000;
    case 'm':
      return amount * 60 * 1000;
    case 'h':
      return amount * 60 * 60 * 1000;
    case 'd':
      return amount * 24 * 60 * 60 * 1000;
    default:
      return 15 * 60 * 1000;
  }
}
