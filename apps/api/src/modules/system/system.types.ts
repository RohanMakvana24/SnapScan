import type { HealthCheckData, ReadinessCheckData } from '@snapscan/shared';

export type { HealthCheckData, ReadinessCheckData };

export interface SystemReadinessResult {
  ready: boolean;
  payload: ReadinessCheckData;
}
