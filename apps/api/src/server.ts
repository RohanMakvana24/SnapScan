import { createApp } from './app';
import { getEnv } from './config/env';
import { logger } from './config/logger';
import { verifyDatabaseConnection } from './core/database/prisma';
import { registerGracefulShutdown } from './utils/shutdown';

async function bootstrap(): Promise<void> {
  const env = getEnv();
  const app = createApp();

  await verifyDatabaseConnection();

  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        environment: env.NODE_ENV,
        apiBasePath: '/api/v1',
      },
      'SnapScan API server listening',
    );
  });

  registerGracefulShutdown(server);
}

bootstrap().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start SnapScan API server');
  process.exit(1);
});
