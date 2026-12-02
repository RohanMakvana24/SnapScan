import { getEnv } from '../../config/env';
import type { SystemRepository } from './system.repository';
import type { HealthCheckData, SystemReadinessResult } from './system.types';

export class SystemService {
  constructor(private readonly repository: SystemRepository) {}

  public getHealth(): HealthCheckData {
    const env = getEnv();
    return {
      status: 'ok',
      service: 'snapscan-api',
      version: '0.1.0',
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime() * 100) / 100,
      timestamp: new Date().toISOString(),
    };
  }

  public async getReadiness(): Promise<SystemReadinessResult> {
    const dbPing = await this.repository.checkDatabaseConnectivity();

    return {
      ready: dbPing.connected,
      payload: {
        status: dbPing.connected ? 'ready' : 'not_ready',
        checks: {
          database: {
            status: dbPing.connected ? 'up' : 'down',
            ...(dbPing.latencyMs !== undefined ? { latencyMs: dbPing.latencyMs } : {}),
          },
        },
        timestamp: new Date().toISOString(),
      },
    };
  }
}
