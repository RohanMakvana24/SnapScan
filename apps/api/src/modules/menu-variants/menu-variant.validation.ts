import { AVAILABILITY_STATUSES } from '@snapscan/shared';
import { z } from 'zod';
import { MONEY_INPUT_REGEX } from '../menu-categories/menu-shared.utils';

export const moneyInputSchema = z
  .union([z.string(), z.number()])
  .transform((val) => (typeof val === 'number' ? String(val) : val.trim()))
  .refine((val) => MONEY_INPUT_REGEX.test(val), {
    message: 'Price must be a non-negative amount with up to 2 decimal places',
  });

export const optionalNullableMoneyInputSchema = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null) return null;
    const str = typeof val === 'number' ? String(val) : val.trim();
    return str.length === 0 ? null : str;
  })
  .refine((val) => val === undefined || val === null || MONEY_INPUT_REGEX.test(val), {
    message: 'Compare-at price must be a non-negative amount with up to 2 decimal places',
  });

export const menuItemVariantParentParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
    itemId: z.string().uuid('Invalid menu item identifier'),
  })
  .strict();

export const menuVariantParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
    itemId: z.string().uuid('Invalid menu item identifier'),
    variantId: z.string().uuid('Invalid variant identifier'),
  })
  .strict();

export const createMenuVariantBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Variant name is required').max(80),
    price: moneyInputSchema,
    compareAtPrice: optionalNullableMoneyInputSchema,
    unitLabel: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    availabilityStatus: z.enum(AVAILABILITY_STATUSES).default('AVAILABLE'),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateMenuVariantBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Variant name is required').max(80).optional(),
    price: moneyInputSchema.optional(),
    compareAtPrice: optionalNullableMoneyInputSchema,
    unitLabel: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    availabilityStatus: z.enum(AVAILABILITY_STATUSES).optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one variant field to update',
  });

export type CreateMenuVariantInput = z.input<typeof createMenuVariantBodySchema>;
export type UpdateMenuVariantInput = z.input<typeof updateMenuVariantBodySchema>;
