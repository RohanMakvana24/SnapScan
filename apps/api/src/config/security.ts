import type { Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { ERROR_CODES } from '@snapscan/shared';
import { sendError } from '../core/responses/api-response';
import { getEnv } from './env';

export function createHelmetMiddleware() {
  return helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'no-referrer' },
  });
}

export function createRateLimitMiddleware() {
  const env = getEnv();

  return rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      sendError(res, {
        statusCode: 429,
        message: 'Too many requests. Please try again later.',
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
        requestId: req.requestId || 'unknown',
      });
    },
  });
}

export function createLoginRateLimitMiddleware() {
  const env = getEnv();

  return rateLimit({
    windowMs: env.LOGIN_RATE_LIMIT_WINDOW_MS,
    limit: env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      sendError(res, {
        statusCode: 429,
        message: 'Too many login attempts. Please wait before trying again.',
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
        requestId: req.requestId || 'unknown',
      });
    },
  });
}

export function createUploadRateLimitMiddleware() {
  const env = getEnv();

  return rateLimit({
    windowMs: env.UPLOAD_RATE_LIMIT_WINDOW_MS,
    limit: env.UPLOAD_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (req: Request, res: Response) => {
      sendError(res, {
        statusCode: 429,
        message: 'Too many media upload requests. Please wait before trying again.',
        code: ERROR_CODES.RATE_LIMIT_EXCEEDED,
        requestId: req.requestId || 'unknown',
      });
    },
  });
}
