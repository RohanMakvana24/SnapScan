import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';
import { parseEnv } from '../src/config/env';

const VALID_BASE_ENV = {
  NODE_ENV: 'development',
  PORT: '5000',
  DATABASE_URL: 'mysql://username:password@localhost:3306/snapscan',
  FRONTEND_URL: 'http://localhost:3000',
  LOG_LEVEL: 'info',
  JWT_ACCESS_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef',
};

describe('Backend environment validation', () => {
  it('parses valid environment variables with sensible defaults', () => {
    const parsed = parseEnv(VALID_BASE_ENV);

    expect(parsed.NODE_ENV).toBe('development');
    expect(parsed.PORT).toBe(5000);
    expect(parsed.RATE_LIMIT_WINDOW_MS).toBe(900000);
    expect(parsed.RATE_LIMIT_MAX).toBe(100);
    expect(parsed.LOGIN_RATE_LIMIT_MAX).toBe(10);
    expect(parsed.BODY_LIMIT).toBe('100kb');
    expect(parsed.JWT_ACCESS_EXPIRES_IN).toBe('15m');
    expect(parsed.REFRESH_TOKEN_EXPIRES_IN_DAYS).toBe(7);
    expect(parsed.COOKIE_SAME_SITE).toBe('lax');
  });

  it('supports comma-separated CORS origins in FRONTEND_URL', () => {
    const parsed = parseEnv({
      ...VALID_BASE_ENV,
      FRONTEND_URL: 'http://localhost:3000, https://app.snapscan.example',
    });

    expect(parsed.FRONTEND_URL).toContain('https://app.snapscan.example');
  });

  it('fails when DATABASE_URL is missing', () => {
    const { DATABASE_URL: _removed, ...missingDb } = VALID_BASE_ENV;

    expect(() => parseEnv(missingDb)).toThrow(ZodError);
  });

  it('fails when DATABASE_URL does not use mysql://', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/snapscan',
      }),
    ).toThrow(ZodError);
  });

  it('fails when FRONTEND_URL contains an invalid URL', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        FRONTEND_URL: 'not-a-valid-origin',
      }),
    ).toThrow(ZodError);
  });

  it('fails when JWT_ACCESS_SECRET is shorter than 32 characters', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        JWT_ACCESS_SECRET: 'too-short-secret',
      }),
    ).toThrow(ZodError);
  });

  it('fails when COOKIE_SAME_SITE=none without COOKIE_SECURE=true', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        COOKIE_SAME_SITE: 'none',
        COOKIE_SECURE: 'false',
      }),
    ).toThrow(ZodError);
  });

  it('fails in production when COOKIE_SECURE=false', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'false',
        STORAGE_PROVIDER: 'r2',
        R2_ACCOUNT_ID: 'acc-1',
        R2_ACCESS_KEY_ID: 'key-1',
        R2_SECRET_ACCESS_KEY: 'secret-1',
        R2_BUCKET_NAME: 'bucket-1',
        R2_PUBLIC_BASE_URL: 'https://cdn.example.com',
      }),
    ).toThrow(ZodError);
  });

  it('fails in production when STORAGE_PROVIDER is local instead of r2', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        NODE_ENV: 'production',
        COOKIE_SECURE: 'true',
        STORAGE_PROVIDER: 'local',
      }),
    ).toThrow(ZodError);
  });

  it('fails when STORAGE_PROVIDER=r2 without complete R2 credentials', () => {
    expect(() =>
      parseEnv({
        ...VALID_BASE_ENV,
        STORAGE_PROVIDER: 'r2',
        R2_ACCOUNT_ID: 'acc-1',
      }),
    ).toThrow(ZodError);
  });

  it('accepts valid R2 storage configuration in production', () => {
    const parsed = parseEnv({
      ...VALID_BASE_ENV,
      NODE_ENV: 'production',
      COOKIE_SECURE: 'true',
      STORAGE_PROVIDER: 'r2',
      R2_ACCOUNT_ID: 'acc-1',
      R2_ACCESS_KEY_ID: 'key-1',
      R2_SECRET_ACCESS_KEY: 'secret-1',
      R2_BUCKET_NAME: 'snapscan-media',
      R2_PUBLIC_BASE_URL: 'https://media.snapscan.example',
    });

    expect(parsed.STORAGE_PROVIDER).toBe('r2');
    expect(parsed.MAX_IMAGE_SIZE_MB).toBe(5);
  });
});
