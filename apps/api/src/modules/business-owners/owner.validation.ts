import { z } from 'zod';

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'Phone number must be at least 7 characters')
  .max(32, 'Phone number must not exceed 32 characters')
  .regex(/^[+0-9()\s-]+$/, 'Phone number contains invalid characters')
  .nullable()
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const createOwnerBodySchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120, 'Full name is too long'),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .max(255, 'Email is too long')
      .email('Enter a valid email address')
      .transform((value) => value.toLowerCase()),
    phone: phoneSchema,
  })
  .strict();

export const assignBusinessOwnerBodySchema = z.discriminatedUnion('mode', [
  z
    .object({
      mode: z.literal('existing'),
      userId: z.string().uuid('Invalid business owner identifier'),
    })
    .strict(),
  z
    .object({
      mode: z.literal('create'),
      fullName: z.string().trim().min(2, 'Full name is required').max(120, 'Full name is too long'),
      email: z
        .string()
        .trim()
        .min(1, 'Email is required')
        .max(255, 'Email is too long')
        .email('Enter a valid email address')
        .transform((value) => value.toLowerCase()),
      phone: phoneSchema,
    })
    .strict(),
]);

export type AssignBusinessOwnerInput = z.infer<typeof assignBusinessOwnerBodySchema>;

export const updateOwnerBodySchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name is too long')
      .optional(),
    email: z
      .string()
      .trim()
      .min(1, 'Email is required')
      .max(255, 'Email is too long')
      .email('Enter a valid email address')
      .transform((value) => value.toLowerCase())
      .optional(),
    phone: phoneSchema,
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const updateOwnerStatusBodySchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
    reason: z.string().trim().max(250).optional(),
  })
  .strict();

export const ownerIdParamsSchema = z
  .object({
    ownerId: z.string().uuid('Invalid owner identifier'),
  })
  .strict();

export const businessOwnerParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
    ownerId: z.string().uuid('Invalid owner identifier'),
  })
  .strict();

export const listOwnersQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((value) => (value && value.length > 0 ? value : undefined)),
    status: z.enum(['ALL', 'ACTIVE', 'INACTIVE', 'SUSPENDED']).default('ALL'),
    sortBy: z.enum(['createdAt', 'fullName', 'lastLoginAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export type ListOwnersQuery = z.infer<typeof listOwnersQuerySchema>;
