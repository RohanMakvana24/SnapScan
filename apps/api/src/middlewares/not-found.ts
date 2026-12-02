import type { NextFunction, Request, Response } from 'express';
import { NotFoundError } from '../core/errors/app-error';

export function notFoundMiddleware(req: Request, _res: Response, next: NextFunction): void {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
}
