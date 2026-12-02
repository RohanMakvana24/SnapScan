import path from 'node:path';
import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') {
  dotenv.config({ quiet: true } as Parameters<typeof dotenv.config>[0]);
  dotenv.config({
    path: path.resolve(__dirname, '../../.env'),
    quiet: true,
  } as Parameters<typeof dotenv.config>[0]);
}

const isHttpUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

const isMysqlUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'mysql:' && Boolean(parsed.hostname) && parsed.pathname.length > 1;
  } catch {
    return false;
  }
};

const booleanStringSchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((value) => (typeof value === 'boolean' ? value : value === 'true'));

const durationStringSchema = z
  .string()
  .trim()
  .regex(/^\d+(s|m|h|d)$/, 'Must be a valid duration string such as 15m, 1h, or 900s');

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DATABASE_URL: z
      .string()
      .trim()
      .min(1, 'DATABASE_URL is required')
      .refine(
        isMysqlUrl,
        'DATABASE_URL must be a valid mysql:// connection URL including database name',
      ),
    FRONTEND_URL: z
      .string()
      .trim()
      .min(1, 'FRONTEND_URL is required')
      .refine(
        (value) =>
          value
            .split(',')
            .map((origin) => origin.trim())
            .filter(Boolean)
            .every(isHttpUrl),
        'FRONTEND_URL must be a valid http:// or https:// origin (or comma-separated origins)',
      ),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
    LOGIN_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(10),
    UPLOAD_RATE_LIMIT_WINDOW_MS: z.coerce
      .number()
      .int()
      .positive()
      .default(15 * 60 * 1000),
    UPLOAD_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(30),
    BODY_LIMIT: z.string().trim().min(2).default('100kb'),
    JWT_ACCESS_SECRET: z
      .string()
      .trim()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
    JWT_ACCESS_EXPIRES_IN: durationStringSchema.default('15m'),
    REFRESH_TOKEN_EXPIRES_IN_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    JWT_ISSUER: z.string().trim().min(1).default('snapscan-api'),
    JWT_AUDIENCE: z.string().trim().min(1).default('snapscan-web'),
    COOKIE_SECURE: booleanStringSchema.default(false),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),

    // Storage configuration
    STORAGE_PROVIDER: z.enum(['local', 'r2']).default('local'),
    LOCAL_STORAGE_PATH: z.string().trim().min(1).default('./uploads'),
    MAX_IMAGE_SIZE_MB: z.coerce.number().int().min(1).max(20).default(5),
    R2_ACCOUNT_ID: optionalNonEmptyString,
    R2_ACCESS_KEY_ID: optionalNonEmptyString,
    R2_SECRET_ACCESS_KEY: optionalNonEmptyString,
    R2_BUCKET_NAME: optionalNonEmptyString,
    R2_PUBLIC_BASE_URL: optionalNonEmptyString,
  })
  .superRefine((data, ctx) => {
    if (data.COOKIE_SAME_SITE === 'none' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true when COOKIE_SAME_SITE is set to none',
      });
    }
    if (data.NODE_ENV === 'production' && !data.COOKIE_SECURE) {
      ctx.addIssue({
        code: 'custom',
        path: ['COOKIE_SECURE'],
        message: 'COOKIE_SECURE must be true in production',
      });
    }
    if (data.NODE_ENV === 'production' && data.STORAGE_PROVIDER !== 'r2') {
      ctx.addIssue({
        code: 'custom',
        path: ['STORAGE_PROVIDER'],
        message: 'STORAGE_PROVIDER must be set to r2 in production',
      });
    }
    if (data.STORAGE_PROVIDER === 'r2') {
      const requiredR2: Array<[keyof typeof data, string]> = [
        ['R2_ACCOUNT_ID', 'R2_ACCOUNT_ID is required when STORAGE_PROVIDER=r2'],
        ['R2_ACCESS_KEY_ID', 'R2_ACCESS_KEY_ID is required when STORAGE_PROVIDER=r2'],
        ['R2_SECRET_ACCESS_KEY', 'R2_SECRET_ACCESS_KEY is required when STORAGE_PROVIDER=r2'],
        ['R2_BUCKET_NAME', 'R2_BUCKET_NAME is required when STORAGE_PROVIDER=r2'],
        ['R2_PUBLIC_BASE_URL', 'R2_PUBLIC_BASE_URL is required when STORAGE_PROVIDER=r2'],
      ];
      for (const [key, msg] of requiredR2) {
        if (!data[key]) {
          ctx.addIssue({ code: 'custom', path: [key], message: msg });
        }
      }
      if (data.R2_PUBLIC_BASE_URL && !isHttpUrl(data.R2_PUBLIC_BASE_URL)) {
        ctx.addIssue({
          code: 'custom',
          path: ['R2_PUBLIC_BASE_URL'],
          message: 'R2_PUBLIC_BASE_URL must be a valid http:// or https:// URL',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

export function parseEnv(rawEnv: Record<string, string | undefined>): Env {
  return envSchema.parse(rawEnv);
}

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) {
    return cachedEnv;
  }

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    console.error(`[snapscan-api] Invalid environment configuration:\n${formatted}`);
    process.exit(1);
  }

  cachedEnv = result.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
