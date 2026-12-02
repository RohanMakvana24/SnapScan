import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { ConflictError } from '../core/errors/app-error';
import { hashPassword, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '../core/security/password';
import { recordAuditEvent } from '../modules/audit/audit.service';
import { AUDIT_ACTIONS } from '../modules/audit/audit.types';

export const bootstrapAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  email: z
    .string()
    .trim()
    .email('Enter a valid email address')
    .max(255)
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
    .max(PASSWORD_MAX_LENGTH, `Password must not exceed ${PASSWORD_MAX_LENGTH} characters`),
});

export type BootstrapAdminInput = z.infer<typeof bootstrapAdminSchema>;

export async function bootstrapSuperAdmin(
  rawInput: BootstrapAdminInput,
  db: PrismaClient,
): Promise<{ id: string; fullName: string; email: string }> {
  const input = bootstrapAdminSchema.parse(rawInput);

  const existingSuperAdminCount = await db.user.count({
    where: { role: 'SUPER_ADMIN' },
  });

  if (existingSuperAdminCount > 0) {
    throw new ConflictError(
      'A Super Admin account already exists. Refusing to create a duplicate bootstrap administrator.',
    );
  }

  const existingEmail = await db.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingEmail) {
    throw new ConflictError('An account with this email address already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const requestId = `cli-bootstrap-${randomUUID()}`;

  return db.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        fullName: input.fullName,
        email: input.email,
        passwordHash,
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        mustChangePassword: false,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
      },
    });

    await recordAuditEvent(
      {
        actorId: created.id,
        action: AUDIT_ACTIONS.ADMIN_BOOTSTRAPPED,
        entityType: 'user',
        entityId: created.id,
        metadata: { email: created.email, source: 'cli' },
        requestId,
      },
      tx,
    );

    return created;
  });
}
