import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES } from '@snapscan/shared';
import { getEnv } from '../config/env';
import { logger } from '../config/logger';
import { AppError } from '../core/errors/app-error';
import { sendError } from '../core/responses/api-response';

function isJsonSyntaxError(err: unknown): err is SyntaxError & { status: number } {
  return (
    err instanceof SyntaxError && 'status' in err && (err as { status?: unknown }).status === 400
  );
}

export function errorHandlerMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const requestId = req.requestId || 'unknown';
  const env = getEnv();

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error({ err, requestId, code: err.code }, err.message);
    } else {
      logger.warn({ requestId, code: err.code, statusCode: err.statusCode }, err.message);
    }

    const safeMessage =
      env.NODE_ENV === 'production' && !err.isOperational ? 'Something went wrong' : err.message;

    sendError(res, {
      statusCode: err.statusCode,
      message: safeMessage,
      code: err.code,
      requestId,
      details: err.details,
    });
    return;
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      field: issue.path.map(String).join('.') || 'request',
      message: issue.message,
    }));

    sendError(res, {
      statusCode: 400,
      message: 'Request validation failed',
      code: ERROR_CODES.VALIDATION_ERROR,
      requestId,
      details,
    });
    return;
  }

  if (isJsonSyntaxError(err)) {
    sendError(res, {
      statusCode: 400,
      message: 'Malformed JSON request body',
      code: ERROR_CODES.BAD_REQUEST,
      requestId,
    });
    return;
  }

  logger.error({ err, requestId }, 'Unhandled server error');

  const fallbackMessage =
    env.NODE_ENV === 'production'
      ? 'Something went wrong'
      : err instanceof Error
        ? err.message
        : 'Something went wrong';

  sendError(res, {
    statusCode: 500,
    message: fallbackMessage,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    requestId,
  });
}
