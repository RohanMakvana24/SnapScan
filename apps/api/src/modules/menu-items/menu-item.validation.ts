import {
  AVAILABILITY_STATUSES,
  BULK_ITEM_ACTIONS,
  DIETARY_TYPES,
  PRICING_TYPES,
} from '@snapscan/shared';
import { z } from 'zod';
import { MENU_SLUG_REGEX } from '../menu-categories/menu-category.validation';
import {
  createMenuVariantBodySchema,
  moneyInputSchema,
  optionalNullableMoneyInputSchema,
} from '../menu-variants/menu-variant.validation';

export const menuItemBusinessParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
  })
  .strict();

export const menuItemParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
    itemId: z.string().uuid('Invalid menu item identifier'),
  })
  .strict();

export const itemSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Product slug must be at least 2 characters')
  .max(160, 'Product slug must not exceed 160 characters')
  .regex(MENU_SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and single hyphens');

export const createMenuItemBodySchema = z
  .object({
    categoryId: z.string().uuid('Select a valid menu category'),
    name: z.string().trim().min(1, 'Product name is required').max(160),
    slug: itemSlugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    basePrice: moneyInputSchema.default('0.00'),
    compareAtPrice: optionalNullableMoneyInputSchema,
    imageAssetId: z.string().uuid('Invalid image asset identifier').nullable().optional(),
    dietaryType: z.enum(DIETARY_TYPES).default('NOT_APPLICABLE'),
    pricingType: z.enum(PRICING_TYPES).default('FIXED'),
    unitLabel: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    availabilityStatus: z.enum(AVAILABILITY_STATUSES).default('AVAILABLE'),
    isFeatured: z.boolean().default(false),
    isActive: z.boolean().default(true),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    variants: z.array(createMenuVariantBodySchema).max(50).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.pricingType === 'VARIANT_BASED') {
      const activeVariants = (data.variants ?? []).filter((v) => v.isActive);
      if (activeVariants.length < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Variant-based products require at least one active variant',
          path: ['variants'],
        });
      }
    }
  });

export const updateMenuItemBodySchema = z
  .object({
    categoryId: z.string().uuid('Select a valid menu category').optional(),
    name: z.string().trim().min(1, 'Product name is required').max(160).optional(),
    slug: itemSlugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    basePrice: moneyInputSchema.optional(),
    compareAtPrice: optionalNullableMoneyInputSchema,
    imageAssetId: z.string().uuid('Invalid image asset identifier').nullable().optional(),
    dietaryType: z.enum(DIETARY_TYPES).optional(),
    pricingType: z.enum(PRICING_TYPES).optional(),
    unitLabel: z
      .string()
      .trim()
      .max(40)
      .nullable()
      .optional()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    availabilityStatus: z.enum(AVAILABILITY_STATUSES).optional(),
    isFeatured: z.boolean().optional(),
    isActive: z.boolean().optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    variants: z.array(createMenuVariantBodySchema).max(50).optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one product field to update',
  });

export const updateMenuItemAvailabilityBodySchema = z
  .object({
    availabilityStatus: z.enum(AVAILABILITY_STATUSES),
  })
  .strict();

export const updateMenuItemStatusBodySchema = z
  .object({
    isActive: z.boolean().optional(),
    isFeatured: z.boolean().optional(),
  })
  .strict()
  .refine((d) => d.isActive !== undefined || d.isFeatured !== undefined, {
    message: 'Specify isActive or isFeatured',
  });

export const reorderMenuItemsBodySchema = z
  .object({
    categoryId: z.string().uuid('Invalid category identifier').optional(),
    orderedIds: z.array(z.string().uuid('Invalid menu item identifier')).min(1).max(500),
  })
  .strict();

export const bulkUpdateMenuItemsBodySchema = z
  .object({
    itemIds: z.array(z.string().uuid('Invalid menu item identifier')).min(1).max(100),
    action: z.enum(BULK_ITEM_ACTIONS),
    targetCategoryId: z.string().uuid('Invalid target category identifier').optional(),
    amountOrPercent: z.union([z.string(), z.number()]).optional(),
    confirm: z.literal(true, {
      error: 'Explicit confirmation is required for bulk operations',
    }),
  })
  .strict();

export const listMenuItemsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(24),
    search: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((v) => (v && v.length > 0 ? v : undefined)),
    categoryId: z.string().uuid().optional(),
    availabilityStatus: z.enum(['ALL', ...AVAILABILITY_STATUSES]).default('ALL'),
    dietaryType: z.enum(['ALL', ...DIETARY_TYPES]).default('ALL'),
    isFeatured: z.enum(['ALL', 'true', 'false']).default('ALL'),
    isActive: z.enum(['ALL', 'true', 'false']).default('ALL'),
    includeArchived: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .default(false),
    sortBy: z.enum(['sortOrder', 'name', 'basePrice', 'createdAt']).default('sortOrder'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  })
  .strict();

export type CreateMenuItemInput = z.input<typeof createMenuItemBodySchema>;
export type UpdateMenuItemInput = z.input<typeof updateMenuItemBodySchema>;
export type ListMenuItemsQuery = z.infer<typeof listMenuItemsQuerySchema>;
export type BulkUpdateMenuItemsInput = z.input<typeof bulkUpdateMenuItemsBodySchema>;
