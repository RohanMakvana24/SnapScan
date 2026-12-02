import type { Server } from 'node:http';
import { logger } from '../config/logger';
import { disconnectDatabase } from '../core/database/prisma';

const SHUTDOWN_TIMEOUT_MS = 10_000;

export function registerGracefulShutdown(server: Server): void {
  let shuttingDown = false;

  const shutdown = (signal: string) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    logger.info(
      { signal },
      'Shutdown signal received; closing HTTP server and database connections',
    );

    const forceTimer = setTimeout(() => {
      logger.error('Graceful shutdown timed out; forcing process exit');
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    forceTimer.unref();

    server.close(async (closeError) => {
      if (closeError) {
        logger.error({ err: closeError }, 'Error closing HTTP server');
      }

      try {
        await disconnectDatabase();
        logger.info('Database disconnected cleanly');
        clearTimeout(forceTimer);
        process.exit(closeError ? 1 : 0);
      } catch (dbError) {
        logger.error({ err: dbError }, 'Error disconnecting database during shutdown');
        clearTimeout(forceTimer);
        process.exit(1);
      }
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}
