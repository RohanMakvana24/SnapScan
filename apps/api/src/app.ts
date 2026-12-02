import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { createCorsOptions } from './config/cors';
import { getEnv } from './config/env';
import { createHelmetMiddleware, createRateLimitMiddleware } from './config/security';
import { errorHandlerMiddleware } from './middlewares/error-handler';
import { notFoundMiddleware } from './middlewares/not-found';
import { requestIdMiddleware } from './middlewares/request-id';
import { requestLoggerMiddleware } from './middlewares/request-logger';
import type { DatabasePingFn } from './modules/system/system.repository';
import { createV1Router } from './routes/v1.routes';

export interface CreateAppOptions {
  databasePingFn?: DatabasePingFn;
  disableRateLimit?: boolean;
  disableLoginRateLimit?: boolean;
}

export function createApp(options: CreateAppOptions = {}): Express {
  const env = getEnv();
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(requestIdMiddleware);
  app.use(requestLoggerMiddleware);
  app.use(createHelmetMiddleware());
  app.use(cors(createCorsOptions()));
  app.use(compression());
  app.use(express.json({ limit: env.BODY_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: env.BODY_LIMIT }));
  app.use(cookieParser());

  if (!options.disableRateLimit) {
    app.use('/api', createRateLimitMiddleware());
  }

  app.use(
    '/api/v1',
    createV1Router({
      databasePingFn: options.databasePingFn,
      disableRateLimit: options.disableRateLimit,
      disableLoginRateLimit: options.disableLoginRateLimit ?? options.disableRateLimit,
    }),
  );

  app.use(notFoundMiddleware);
  app.use(errorHandlerMiddleware);

  return app;
}
