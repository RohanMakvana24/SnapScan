import type { Response } from 'express';
import {
  ERROR_CODES,
  type ApiErrorDetail,
  type ApiErrorResponse,
  type ApiSuccessResponse,
  type ErrorCode,
} from '@snapscan/shared';

interface SendSuccessParams<T> {
  statusCode?: number;
  message?: string;
  data: T;
  requestId: string;
}

interface SendErrorParams {
  statusCode?: number;
  message?: string;
  code?: ErrorCode | string;
  requestId: string;
  details?: ApiErrorDetail[];
}

export function sendSuccess<T>(res: Response, params: SendSuccessParams<T>): Response {
  const payload: ApiSuccessResponse<T> = {
    success: true,
    message: params.message ?? 'Request successful',
    data: params.data,
    requestId: params.requestId,
  };
  return res.status(params.statusCode ?? 200).json(payload);
}

export function sendError(res: Response, params: SendErrorParams): Response {
  const payload: ApiErrorResponse = {
    success: false,
    message: params.message ?? 'Something went wrong',
    code: params.code ?? ERROR_CODES.INTERNAL_SERVER_ERROR,
    requestId: params.requestId,
    ...(params.details && params.details.length > 0 ? { details: params.details } : {}),
  };
  return res.status(params.statusCode ?? 500).json(payload);
}
