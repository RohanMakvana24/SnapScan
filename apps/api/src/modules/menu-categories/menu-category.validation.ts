import { z } from 'zod';

export const MENU_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const menuBusinessParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
  })
  .strict();

export const menuCategoryParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
    categoryId: z.string().uuid('Invalid category identifier'),
  })
  .strict();

export const categorySlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, 'Category slug must be at least 2 characters')
  .max(120, 'Category slug must not exceed 120 characters')
  .regex(MENU_SLUG_REGEX, 'Slug may only contain lowercase letters, numbers, and single hyphens');

export const createMenuCategoryBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Category name is required').max(120),
    slug: categorySlugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    imageAssetId: z.string().uuid('Invalid media asset identifier').nullable().optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().default(true),
  })
  .strict();

export const updateMenuCategoryBodySchema = z
  .object({
    name: z.string().trim().min(1, 'Category name is required').max(120).optional(),
    slug: categorySlugSchema.optional(),
    description: z
      .string()
      .trim()
      .max(500)
      .nullable()
      .optional()
      .transform((val) => (val === undefined ? undefined : val && val.length > 0 ? val : null)),
    imageAssetId: z.string().uuid('Invalid media asset identifier').nullable().optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one category field to update',
  });

export const reorderMenuCategoriesBodySchema = z
  .object({
    orderedIds: z.array(z.string().uuid('Invalid category identifier')).min(1).max(200),
  })
  .strict();

export const archiveMenuCategoryQuerySchema = z
  .object({
    moveItemsToCategoryId: z.string().uuid('Invalid target category identifier').optional(),
  })
  .strict();

export const listMenuCategoriesQuerySchema = z
  .object({
    includeArchived: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .default(false),
  })
  .strict();

export type CreateMenuCategoryInput = z.input<typeof createMenuCategoryBodySchema>;
export type UpdateMenuCategoryInput = z.input<typeof updateMenuCategoryBodySchema>;
