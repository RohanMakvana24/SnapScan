import type { CorsOptions } from 'cors';
import { ERROR_CODES } from '@snapscan/shared';
import { AppError } from '../core/errors/app-error';
import { getEnv } from './env';

export function getAllowedOrigins(): string[] {
  const env = getEnv();
  return env.FRONTEND_URL.split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function createCorsOptions(): CorsOptions {
  const allowedOrigins = new Set(getAllowedOrigins());

  return {
    origin(origin, callback) {
      // Allow server-to-server, curl, and same-origin requests with no Origin header.
      if (!origin) {
        callback(null, true);
        return;
      }

      const normalized = origin.replace(/\/$/, '');
      if (allowedOrigins.has(normalized)) {
        callback(null, true);
        return;
      }

      callback(
        new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: 'Origin not allowed by CORS policy',
        }),
      );
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'X-CSRF-Token'],
    exposedHeaders: ['X-Request-Id'],
    maxAge: 86400,
  };
}
