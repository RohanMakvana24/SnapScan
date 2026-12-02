import pino from 'pino';
import { getEnv } from './env';

export function createLogger() {
  const env = getEnv();

  return pino({
    name: 'snapscan-api',
    level:
      env.NODE_ENV === 'test' && process.env.LOG_LEVEL === undefined ? 'silent' : env.LOG_LEVEL,
    redact: {
      paths: [
        'req.headers.authorization',
        'req.headers.cookie',
        'req.headers["x-csrf-token"]',
        'res.headers["set-cookie"]',
        '*.password',
        '*.currentPassword',
        '*.newPassword',
        '*.passwordHash',
        '*.token',
        '*.tokenHash',
        '*.accessToken',
        '*.refreshToken',
        '*.apiKey',
        '*.secret',
        'databaseUrl',
      ],
      censor: '[REDACTED]',
    },
    base: {
      service: 'snapscan-api',
      environment: env.NODE_ENV,
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  });
}

export const logger = createLogger();
