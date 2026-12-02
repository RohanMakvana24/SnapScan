import jwt from 'jsonwebtoken';
import { afterEach, describe, expect, it } from 'vitest';
import { getEnv, resetEnvCache } from '../src/config/env';
import { TokenExpiredError, UnauthorizedError } from '../src/core/errors/app-error';
import { hashPassword, verifyPassword } from '../src/core/security/password';
import {
  generateOpaqueToken,
  hashOpaqueToken,
  signAccessToken,
  verifyAccessToken,
} from '../src/core/security/tokens';

describe('Password hashing & JWT security primitives', () => {
  const originalExpiresIn = process.env.JWT_ACCESS_EXPIRES_IN;

  afterEach(() => {
    process.env.JWT_ACCESS_EXPIRES_IN = originalExpiresIn;
    resetEnvCache();
  });

  it('hashes passwords with Argon2id and verifies matching/non-matching passwords', async () => {
    const plain = 'Correct-Horse-Battery-Staple-2026!';
    const digest = await hashPassword(plain);

    expect(digest.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(digest, plain)).toBe(true);
    expect(await verifyPassword(digest, 'Wrong-Password-2026!')).toBe(false);
  });

  it('rejects too-short or excessively long passwords during hashing', async () => {
    await expect(hashPassword('short')).rejects.toThrow(RangeError);
    await expect(hashPassword('a'.repeat(129))).rejects.toThrow(RangeError);
  });

  it('signs and verifies HS256 JWT access tokens with expected claims', () => {
    const token = signAccessToken({
      userId: 'user-123',
      role: 'SUPER_ADMIN',
      sessionId: 'session-456',
    });

    const claims = verifyAccessToken(token);
    expect(claims.sub).toBe('user-123');
    expect(claims.role).toBe('SUPER_ADMIN');
    expect(claims.sid).toBe('session-456');
    expect(claims.iss).toBe('snapscan-api');
    expect(claims.aud).toBe('snapscan-web');
  });

  it('rejects expired access tokens with TokenExpiredError', () => {
    const env = getEnv();
    const expired = jwt.sign(
      { role: 'BUSINESS_OWNER', sid: 'session-789' },
      env.JWT_ACCESS_SECRET,
      {
        algorithm: 'HS256',
        subject: 'user-123',
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: -10,
      },
    );

    expect(() => verifyAccessToken(expired)).toThrow(TokenExpiredError);
  });

  it('rejects unsigned (alg=none) or wrong-issuer JWTs', () => {
    const env = getEnv();
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: 'user-1',
        role: 'SUPER_ADMIN',
        sid: 'sess-1',
        iss: env.JWT_ISSUER,
        aud: env.JWT_AUDIENCE,
        exp: Math.floor(Date.now() / 1000) + 600,
      }),
    ).toString('base64url');
    const unsignedToken = `${header}.${payload}.`;

    expect(() => verifyAccessToken(unsignedToken)).toThrow(UnauthorizedError);

    const wrongIssuer = jwt.sign({ role: 'SUPER_ADMIN', sid: 'sess-1' }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      subject: 'user-1',
      issuer: 'wrong-issuer',
      audience: env.JWT_AUDIENCE,
      expiresIn: '15m',
    });
    expect(() => verifyAccessToken(wrongIssuer)).toThrow(UnauthorizedError);
  });

  it('hashes opaque refresh tokens deterministically with SHA-256 without exposing plaintext', () => {
    const raw = generateOpaqueToken();
    const hashed = hashOpaqueToken(raw);

    expect(hashed).toHaveLength(64);
    expect(hashed).not.toBe(raw);
    expect(hashOpaqueToken(raw)).toBe(hashed);
  });
});
