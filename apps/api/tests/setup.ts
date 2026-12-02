import { beforeEach } from 'vitest';
import { resetEnvCache } from '../src/config/env';

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'mysql://snapscan:snapscan_dev@localhost:3308/snapscan_test';
process.env.FRONTEND_URL = 'http://localhost:3000';
process.env.LOG_LEVEL = 'silent';
process.env.JWT_ACCESS_SECRET =
  'test-only-access-secret-key-with-more-than-thirty-two-characters-0123456789';
process.env.JWT_ACCESS_EXPIRES_IN = '15m';
process.env.REFRESH_TOKEN_EXPIRES_IN_DAYS = '7';
process.env.JWT_ISSUER = 'snapscan-api';
process.env.JWT_AUDIENCE = 'snapscan-web';
process.env.COOKIE_SECURE = 'false';
process.env.COOKIE_SAME_SITE = 'lax';
process.env.LOGIN_RATE_LIMIT_MAX = '10';
process.env.STORAGE_PROVIDER = 'local';
process.env.LOCAL_STORAGE_PATH = './uploads-test';
process.env.MAX_IMAGE_SIZE_MB = '5';

beforeEach(() => {
  resetEnvCache();
});
