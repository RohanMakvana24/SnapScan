import type { NextFunction, Request, Response } from 'express';
import { type ZodIssue, type ZodType } from 'zod';
import { ValidationError } from '../core/errors/app-error';

export interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

function formatZodIssues(issues: ZodIssue[], prefix?: string) {
  return issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    const field = path ? (prefix ? `${prefix}.${path}` : path) : (prefix ?? 'request');
    return {
      field,
      message: issue.message,
    };
  });
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const details: Array<{ field: string; message: string }> = [];
    const validated: Record<string, unknown> = {};

    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues, 'params'));
      } else {
        validated.params = result.data;
      }
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues, 'query'));
      } else {
        validated.query = result.data;
      }
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        details.push(...formatZodIssues(result.error.issues, 'body'));
      } else {
        req.body = result.data;
        validated.body = result.data;
      }
    }

    if (details.length > 0) {
      next(new ValidationError('Request validation failed', details));
      return;
    }

    res.locals.validated = validated;
    next();
  };
}
