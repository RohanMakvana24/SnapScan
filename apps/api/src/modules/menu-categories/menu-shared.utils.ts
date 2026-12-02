import { Prisma } from '@prisma/client';
import type { UserRole } from '@snapscan/shared';
import { prisma } from '../../core/database/prisma';
import { ConflictError, ValidationError } from '../../core/errors/app-error';
import { resolveAuthorizedBusiness } from '../../core/tenant/tenant-access';
import type { PrismaDbClient } from '../audit/audit.repository';

export interface ActorBusinessContext {
  actorId: string;
  actorRole: UserRole;
  businessId: string;
  requestId: string;
}

export async function assertAuthorizedMenuBusiness(
  ctx: ActorBusinessContext,
  options: { requireActive?: boolean } = {},
) {
  return resolveAuthorizedBusiness({
    actorId: ctx.actorId,
    actorRole: ctx.actorRole,
    businessId: ctx.businessId,
    allowSuperAdmin: true,
    requireActive: options.requireActive ?? ctx.actorRole === 'BUSINESS_OWNER',
  });
}

export const MONEY_INPUT_REGEX = /^\d+(?:\.\d{1,2})?$/;
export const MAX_MONEY_AMOUNT = new Prisma.Decimal('9999999.99');

export function parseNonNegativeDecimal(value: string | number, field = 'price'): Prisma.Decimal {
  const raw = typeof value === 'number' ? String(value) : value.trim();
  if (!MONEY_INPUT_REGEX.test(raw)) {
    throw new ValidationError('Invalid monetary amount', [
      { field, message: 'Price must be a non-negative amount with at most 2 decimal places' },
    ]);
  }
  const decimal = new Prisma.Decimal(raw).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  if (decimal.isNegative()) {
    throw new ValidationError('Price cannot be negative', [
      { field, message: 'Price must be 0.00 or greater' },
    ]);
  }
  if (decimal.greaterThan(MAX_MONEY_AMOUNT)) {
    throw new ValidationError('Price exceeds allowed maximum', [
      { field, message: `Maximum price is ${MAX_MONEY_AMOUNT.toFixed(2)}` },
    ]);
  }
  return decimal;
}

export function formatDecimalFixed(value: Prisma.Decimal | string | number): string {
  return new Prisma.Decimal(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toFixed(2);
}

export function minDecimal(values: Prisma.Decimal[]): Prisma.Decimal {
  if (values.length === 0) {
    return new Prisma.Decimal('0.00');
  }
  return values.reduce((min, curr) => (curr.lessThan(min) ? curr : min), values[0]!);
}

export async function assertBusinessNotArchived(
  businessId: string,
  db: PrismaDbClient = prisma,
): Promise<void> {
  const row = await db.business.findUnique({
    where: { id: businessId },
    select: { id: true, archivedAt: true },
  });
  if (row?.archivedAt !== null) {
    throw new ConflictError('Cannot modify menu data for an archived business');
  }
}
