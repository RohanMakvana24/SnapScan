import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { resetEnvCache } from '../src/config/env';

describe('API security & CORS foundation', () => {
  const originalRateLimitMax = process.env.RATE_LIMIT_MAX;

  afterEach(() => {
    if (originalRateLimitMax === undefined) {
      delete process.env.RATE_LIMIT_MAX;
    } else {
      process.env.RATE_LIMIT_MAX = originalRateLimitMax;
    }
    resetEnvCache();
  });

  it('applies Helmet security headers and hides X-Powered-By', async () => {
    const app = createApp({
      databasePingFn: async () => ({ connected: true }),
      disableRateLimit: true,
    });

    const response = await request(app).get('/api/v1/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  it('allows configured frontend origin and blocks disallowed origins', async () => {
    const app = createApp({
      databasePingFn: async () => ({ connected: true }),
      disableRateLimit: true,
    });

    const allowed = await request(app).get('/api/v1/health').set('Origin', 'http://localhost:3000');

    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(allowed.headers['access-control-allow-credentials']).toBe('true');

    const blocked = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example.com');

    expect(blocked.status).toBe(403);
    expect(blocked.body).toMatchObject({
      success: false,
      code: 'FORBIDDEN',
      message: 'Origin not allowed by CORS policy',
    });
  });

  it('returns standardized 429 response when rate limit is exceeded', async () => {
    process.env.RATE_LIMIT_MAX = '2';
    resetEnvCache();

    const app = createApp({
      databasePingFn: async () => ({ connected: true }),
    });

    await request(app).get('/api/v1/health').expect(200);
    await request(app).get('/api/v1/health').expect(200);
    const limited = await request(app).get('/api/v1/health');

    expect(limited.status).toBe(429);
    expect(limited.body).toMatchObject({
      success: false,
      code: 'RATE_LIMIT_EXCEEDED',
    });
  });
});
