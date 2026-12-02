import type { Prisma, PrismaClient } from '@prisma/client';
import { prisma } from '../../core/database/prisma';
import type { RecordAuditEventInput } from './audit.types';

export type PrismaDbClient = PrismaClient | Prisma.TransactionClient;

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'temporarypassword',
  'currentpassword',
  'newpassword',
  'token',
  'tokenhash',
  'accesstoken',
  'refreshtoken',
  'csrftoken',
  'authorization',
  'cookie',
  'secret',
]);

export function sanitizeAuditMetadata(
  input: Record<string, unknown> | undefined,
): Prisma.InputJsonValue {
  if (!input) {
    return {};
  }

  const cleanObject = (value: unknown): unknown => {
    if (value === null || value === undefined) {
      return null;
    }
    if (Array.isArray(value)) {
      return value.map(cleanObject);
    }
    if (typeof value === 'object') {
      const result: Record<string, unknown> = {};
      for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
        if (SENSITIVE_KEYS.has(key.toLowerCase())) {
          result[key] = '[REDACTED]';
        } else {
          result[key] = cleanObject(val);
        }
      }
      return result;
    }
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }
    return String(value);
  };

  return cleanObject(input) as Prisma.InputJsonValue;
}

export class AuditRepository {
  public async create(input: RecordAuditEventInput, db: PrismaDbClient = prisma): Promise<void> {
    await db.auditLog.create({
      data: {
        actorId: input.actorId ?? null,
        businessId: input.businessId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: sanitizeAuditMetadata(input.metadata),
        requestId: input.requestId,
      },
    });
  }
}
