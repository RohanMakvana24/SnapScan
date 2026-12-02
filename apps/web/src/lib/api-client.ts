import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { ERROR_CODES, type ApiErrorDetail, type ApiErrorResponse } from '@snapscan/shared';
import { publicEnv } from '@/config/env';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly requestId?: string;
  public readonly details?: ApiErrorDetail[];

  constructor(params: {
    message: string;
    statusCode: number;
    code: string;
    requestId?: string;
    details?: ApiErrorDetail[];
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.statusCode = params.statusCode;
    this.code = params.code;
    this.requestId = params.requestId;
    this.details = params.details;
  }
}

export function normalizeApiError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (error instanceof AxiosError) {
    const responseData = error.response?.data as Partial<ApiErrorResponse> | undefined;
    const statusCode = error.response?.status ?? 0;

    if (responseData && typeof responseData.message === 'string') {
      return new ApiClientError({
        message: responseData.message,
        statusCode,
        code:
          typeof responseData.code === 'string'
            ? responseData.code
            : ERROR_CODES.INTERNAL_SERVER_ERROR,
        requestId: typeof responseData.requestId === 'string' ? responseData.requestId : undefined,
        details: Array.isArray(responseData.details) ? responseData.details : undefined,
      });
    }

    if (error.code === 'ECONNABORTED') {
      return new ApiClientError({
        message: 'Request timed out. Please try again.',
        statusCode: 408,
        code: 'REQUEST_TIMEOUT',
      });
    }

    return new ApiClientError({
      message: error.message || 'Unable to reach the SnapScan API server.',
      statusCode,
      code: 'NETWORK_ERROR',
    });
  }

  if (error instanceof Error) {
    return new ApiClientError({
      message: error.message,
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    });
  }

  return new ApiClientError({
    message: 'An unexpected error occurred.',
    statusCode: 500,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
  });
}

export function getCookieValue(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  const prefix = `${name}=`;
  for (const item of cookies) {
    if (item.startsWith(prefix)) {
      return decodeURIComponent(item.slice(prefix.length));
    }
  }
  return null;
}

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);
const IDEMPOTENT_RETRY_METHODS = new Set(['get', 'head', 'options', 'put', 'delete']);
const NON_REFRESHABLE_PATHS = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/logout-all',
  '/auth/change-password',
]);

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
}

let inFlightRefreshPromise: Promise<void> | null = null;
let authFailureHandler: (() => void) | null = null;

export function registerAuthFailureHandler(handler: (() => void) | null): void {
  authFailureHandler = handler;
}

async function performSingleFlightRefresh(client: AxiosInstance): Promise<void> {
  if (!inFlightRefreshPromise) {
    inFlightRefreshPromise = (async () => {
      let csrfToken = getCookieValue('snapscan_csrf_token');
      if (!csrfToken) {
        const csrfResponse = await client.get<{ data: { csrfToken: string } }>('/auth/csrf');
        csrfToken = csrfResponse.data?.data?.csrfToken ?? getCookieValue('snapscan_csrf_token');
      }

      await client.post(
        '/auth/refresh',
        {},
        {
          headers: csrfToken ? { 'X-CSRF-Token': csrfToken } : undefined,
        },
      );
    })().finally(() => {
      inFlightRefreshPromise = null;
    });
  }

  return inFlightRefreshPromise;
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: publicEnv.NEXT_PUBLIC_API_URL,
  timeout: 10_000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
    config.headers.delete('Content-Type');
  }
  const method = (config.method ?? 'get').toLowerCase();
  if (MUTATING_METHODS.has(method)) {
    const csrfToken = getCookieValue('snapscan_csrf_token');
    if (csrfToken) {
      config.headers.set('X-CSRF-Token', csrfToken);
    }
  }
  return config;
});

export async function ensureCsrfTokenHeader(): Promise<Record<string, string> | undefined> {
  let token = getCookieValue('snapscan_csrf_token');
  if (!token) {
    const res = await apiClient.get<{ data: { csrfToken: string } }>('/auth/csrf');
    token = res.data?.data?.csrfToken ?? null;
  }
  return token ? { 'X-CSRF-Token': token } : undefined;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (error instanceof AxiosError && error.config) {
      const originalConfig = error.config as RetryableRequestConfig;
      const status = error.response?.status;
      const requestUrl = originalConfig.url ?? '';
      const method = (originalConfig.method ?? 'get').toLowerCase();

      const isNonRefreshable = Array.from(NON_REFRESHABLE_PATHS).some((path) =>
        requestUrl.endsWith(path),
      );

      if (status === 401 && !originalConfig._retried && !isNonRefreshable) {
        try {
          await performSingleFlightRefresh(apiClient);
          if (IDEMPOTENT_RETRY_METHODS.has(method)) {
            originalConfig._retried = true;
            return apiClient.request(originalConfig);
          }
        } catch (refreshError) {
          authFailureHandler?.();
          return Promise.reject(normalizeApiError(refreshError));
        }
      }
    }

    return Promise.reject(normalizeApiError(error));
  },
);
