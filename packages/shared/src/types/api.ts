import type { ErrorCode } from '../constants/error-codes';

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  message: string;
  data: T;
  requestId: string;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  code: ErrorCode | string;
  requestId: string;
  details?: ApiErrorDetail[];
}

export type ApiResponse<T = unknown> = ApiSuccessResponse<T> | ApiErrorResponse;

export interface HealthCheckData {
  status: 'ok';
  service: string;
  version: string;
  environment: string;
  uptimeSeconds: number;
  timestamp: string;
}

export interface ReadinessCheckData {
  status: 'ready' | 'not_ready';
  checks: {
    database: {
      status: 'up' | 'down';
      latencyMs?: number;
    };
  };
  timestamp: string;
}
