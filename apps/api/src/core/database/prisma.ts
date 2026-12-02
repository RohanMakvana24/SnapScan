import { PrismaClient } from '@prisma/client';
import { getEnv } from '../../config/env';
import { logger } from '../../config/logger';

const globalForPrisma = globalThis as unknown as {
  prismaClient?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  const env = getEnv();
  return new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });
}

export const prisma: PrismaClient = globalForPrisma.prismaClient ?? createPrismaClient();

if (getEnv().NODE_ENV !== 'production') {
  globalForPrisma.prismaClient = prisma;
}

export interface DatabasePingResult {
  connected: boolean;
  latencyMs?: number;
}

export async function pingDatabase(): Promise<DatabasePingResult> {
  const startedAt = performance.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      connected: true,
      latencyMs: Math.round((performance.now() - startedAt) * 100) / 100,
    };
  } catch (error) {
    logger.warn({ err: error }, 'Database readiness ping failed');
    return {
      connected: false,
    };
  }
}

export async function verifyDatabaseConnection(): Promise<boolean> {
  const result = await pingDatabase();
  if (result.connected) {
    logger.info({ latencyMs: result.latencyMs }, 'MySQL database connection verified');
  } else {
    logger.warn(
      'MySQL database unreachable on startup; /api/v1/ready will report 503 until available',
    );
  }
  return result.connected;
}

export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
}
