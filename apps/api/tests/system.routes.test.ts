import express from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createApp } from '../src/app';
import { resetEnvCache } from '../src/config/env';
import { errorHandlerMiddleware } from '../src/middlewares/error-handler';
import { requestIdMiddleware } from '../src/middlewares/request-id';
import { validate } from '../src/middlewares/validate';

describe('System routes & standardized error handling', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalCookieSecure = process.env.COOKIE_SECURE;
  const originalStorageProvider = process.env.STORAGE_PROVIDER;
  const originalR2AccountId = process.env.R2_ACCOUNT_ID;
  const originalR2AccessKeyId = process.env.R2_ACCESS_KEY_ID;
  const originalR2SecretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const originalR2BucketName = process.env.R2_BUCKET_NAME;
  const originalR2PublicBaseUrl = process.env.R2_PUBLIC_BASE_URL;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
    process.env.COOKIE_SECURE = originalCookieSecure;
    process.env.STORAGE_PROVIDER = originalStorageProvider;
    process.env.R2_ACCOUNT_ID = originalR2AccountId;
    process.env.R2_ACCESS_KEY_ID = originalR2AccessKeyId;
    process.env.R2_SECRET_ACCESS_KEY = originalR2SecretAccessKey;
    process.env.R2_BUCKET_NAME = originalR2BucketName;
    process.env.R2_PUBLIC_BASE_URL = originalR2PublicBaseUrl;
    resetEnvCache();
  });

  it('GET /api/v1/health returns standardized success response and preserves safe request ID', async () => {
    const app = createApp({
      databasePingFn: async () => ({ connected: true, latencyMs: 1.5 }),
      disableRateLimit: true,
    });

    const response = await request(app).get('/api/v1/health').set('X-Request-Id', 'req_test_123');

    expect(response.status).toBe(200);
    expect(response.headers['x-request-id']).toBe('req_test_123');
    expect(response.body).toMatchObject({
      success: true,
      message: 'API is healthy',
      requestId: 'req_test_123',
      data: {
        status: 'ok',
        service: 'snapscan-api',
        version: '0.1.0',
      },
    });
  });

  it('GET /api/v1/ready returns 200 when database ping succeeds', async () => {
    const app = createApp({
      databasePingFn: async () => ({ connected: true, latencyMs: 2.34 }),
      disableRateLimit: true,
    });

    const response = await request(app).get('/api/v1/ready');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      message: 'Service is ready',
      data: {
        status: 'ready',
        checks: {
          database: {
            status: 'up',
            latencyMs: 2.34,
          },
        },
      },
    });
    expect(typeof response.body.requestId).toBe('string');
  });

  it('GET /api/v1/ready returns HTTP 503 standardized error when database is unavailable', async () => {
    const app = createApp({
      databasePingFn: async () => ({ connected: false }),
      disableRateLimit: true,
    });

    const response = await request(app).get('/api/v1/ready');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      success: false,
      message: 'Database connection unavailable',
      code: 'DATABASE_UNAVAILABLE',
    });
    expect(typeof response.body.requestId).toBe('string');
  });

  it('returns standardized 404 response for unknown routes', async () => {
    const app = createApp({
      databasePingFn: async () => ({ connected: true }),
      disableRateLimit: true,
    });

    const response = await request(app).get('/api/v1/nonexistent-endpoint');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({
      success: false,
      code: 'NOT_FOUND',
    });
    expect(response.body.message).toContain('/api/v1/nonexistent-endpoint');
    expect(typeof response.body.requestId).toBe('string');
  });

  it('formats Zod validation failures via validate middleware', async () => {
    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.use(express.json());
    testApp.post(
      '/test-validate',
      validate({
        body: z.object({
          slug: z.string().min(3),
        }),
      }),
      (_req, res) => {
        res.status(200).json({ ok: true });
      },
    );
    testApp.use(errorHandlerMiddleware);

    const response = await request(testApp).post('/test-validate').send({ slug: 'a' });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      success: false,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
    });
    expect(response.body.details).toEqual([
      expect.objectContaining({
        field: 'body.slug',
      }),
    ]);
  });

  it('redacts internal error messages in production mode', async () => {
    process.env.NODE_ENV = 'production';
    process.env.COOKIE_SECURE = 'true';
    process.env.STORAGE_PROVIDER = 'r2';
    process.env.R2_ACCOUNT_ID = 'test-account-id';
    process.env.R2_ACCESS_KEY_ID = 'test-access-key';
    process.env.R2_SECRET_ACCESS_KEY = 'test-secret-key';
    process.env.R2_BUCKET_NAME = 'snapscan-media';
    process.env.R2_PUBLIC_BASE_URL = 'https://media.snapscan.example';
    resetEnvCache();

    const testApp = express();
    testApp.use(requestIdMiddleware);
    testApp.get('/boom', () => {
      throw new Error('mysql://secret:password@db-internal/snapscan failed');
    });
    testApp.use(errorHandlerMiddleware);

    const response = await request(testApp).get('/boom');

    expect(response.status).toBe(500);
    expect(response.body).toMatchObject({
      success: false,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong',
    });
    expect(JSON.stringify(response.body)).not.toContain('secret');
    expect(JSON.stringify(response.body)).not.toContain('stack');
  });
});
