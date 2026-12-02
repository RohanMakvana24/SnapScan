import { ERROR_CODES, type ApiErrorDetail, type ErrorCode } from '@snapscan/shared';

export interface AppErrorOptions {
  message: string;
  statusCode: number;
  code: ErrorCode | string;
  isOperational?: boolean;
  details?: ApiErrorDetail[];
  cause?: unknown;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: ErrorCode | string;
  public readonly isOperational: boolean;
  public readonly details?: ApiErrorDetail[];

  constructor(options: AppErrorOptions) {
    super(options.message, { cause: options.cause });
    this.name = new.target.name;
    this.statusCode = options.statusCode;
    this.code = options.code;
    this.isOperational = options.isOperational ?? true;
    this.details = options.details;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: ApiErrorDetail[]) {
    super({ statusCode: 400, code: ERROR_CODES.BAD_REQUEST, message, details });
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Validation failed', details?: ApiErrorDetail[]) {
    super({ statusCode: 400, code: ERROR_CODES.VALIDATION_ERROR, message, details });
  }
}

export class UnauthorizedError extends AppError {
  constructor(
    message = 'Authentication required',
    code: ErrorCode | string = ERROR_CODES.UNAUTHORIZED,
  ) {
    super({ statusCode: 401, code, message });
  }
}

export class TokenExpiredError extends UnauthorizedError {
  constructor(message = 'Access token has expired') {
    super(message, ERROR_CODES.TOKEN_EXPIRED);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Access denied', code: ErrorCode | string = ERROR_CODES.FORBIDDEN) {
    super({ statusCode: 403, code, message });
  }
}

export class PasswordChangeRequiredError extends ForbiddenError {
  constructor(message = 'Password change is required before accessing this resource') {
    super(message, ERROR_CODES.PASSWORD_CHANGE_REQUIRED);
  }
}

export class CsrfError extends ForbiddenError {
  constructor(message = 'Invalid or missing CSRF token') {
    super(message, ERROR_CODES.CSRF_INVALID);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super({ statusCode: 404, code: ERROR_CODES.NOT_FOUND, message });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource conflict') {
    super({ statusCode: 409, code: ERROR_CODES.CONFLICT, message });
  }
}

export class ServiceUnavailableError extends AppError {
  constructor(
    message = 'Service temporarily unavailable',
    code: ErrorCode | string = ERROR_CODES.SERVICE_UNAVAILABLE,
  ) {
    super({ statusCode: 503, code, message });
  }
}

export class DatabaseUnavailableError extends ServiceUnavailableError {
  constructor(message = 'Database connection unavailable') {
    super(message, ERROR_CODES.DATABASE_UNAVAILABLE);
  }
}

export class InternalServerError extends AppError {
  constructor(message = 'Something went wrong', cause?: unknown) {
    super({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message,
      isOperational: false,
      cause,
    });
  }
}
