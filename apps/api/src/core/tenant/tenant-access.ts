import type { BusinessStatus, UserRole } from '@snapscan/shared';
import { z } from 'zod';
import { prisma } from '../database/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

const uuidSchema = z.string().uuid();

export interface AuthorizedBusinessContext {
  id: string;
  name: string;
  slug: string;
  status: BusinessStatus;
}

export interface ResolveBusinessAccessOptions {
  actorId: string;
  actorRole: UserRole;
  businessId: string;
  allowSuperAdmin?: boolean;
  requireActive?: boolean;
}

/**
 * Resolves and verifies tenant access server-side against Business and BusinessMember.
 * Never trusts a client-supplied businessId without membership or explicit Super Admin authorization.
 */
export async function resolveAuthorizedBusiness(
  options: ResolveBusinessAccessOptions,
): Promise<AuthorizedBusinessContext> {
  const parsedId = uuidSchema.safeParse(options.businessId);
  if (!parsedId.success) {
    throw new ValidationError('Invalid business identifier', [
      { field: 'businessId', message: 'Must be a valid UUID' },
    ]);
  }

  const businessId = parsedId.data;
  const allowSuperAdmin = options.allowSuperAdmin ?? true;
  const requireActive = options.requireActive ?? true;

  if (options.actorRole === 'SUPER_ADMIN') {
    if (!allowSuperAdmin) {
      throw new ForbiddenError('Super Admin access is not permitted for this operation');
    }

    const business = await prisma.business.findUnique({
      where: { id: businessId },
      select: { id: true, name: true, slug: true, status: true, archivedAt: true },
    });

    if (!business) {
      throw new NotFoundError('Business not found');
    }

    if (requireActive && (business.archivedAt !== null || business.status !== 'ACTIVE')) {
      throw new ForbiddenError('Business is inactive, suspended, or archived');
    }

    return {
      id: business.id,
      name: business.name,
      slug: business.slug,
      status: business.status,
    };
  }

  // For BUSINESS_OWNER, query membership directly so non-members cannot enumerate business IDs.
  const membership = await prisma.businessMember.findUnique({
    where: {
      businessId_userId: {
        businessId,
        userId: options.actorId,
      },
    },
    select: {
      business: {
        select: { id: true, name: true, slug: true, status: true, archivedAt: true },
      },
    },
  });

  if (!membership || membership.business.archivedAt !== null) {
    throw new ForbiddenError('You do not have access to this business');
  }

  if (requireActive && membership.business.status !== 'ACTIVE') {
    throw new ForbiddenError('Business is inactive or suspended');
  }

  return {
    id: membership.business.id,
    name: membership.business.name,
    slug: membership.business.slug,
    status: membership.business.status,
  };
}

/**
 * Helper for future tenant-scoped repositories to enforce explicit businessId filtering.
 */
export function scopeToTenant<T extends Record<string, unknown>>(
  businessId: string,
  where?: T,
): T & { businessId: string } {
  return {
    ...(where ?? ({} as T)),
    businessId,
  };
}
