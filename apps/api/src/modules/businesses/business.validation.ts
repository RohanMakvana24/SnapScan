import { z } from 'zod';
import { businessBrandingInputSchema } from '../business-branding/business-branding.validation';
import { businessHourSlotSchema } from '../business-hours/business-hours.validation';
import { assignBusinessOwnerBodySchema } from '../business-owners/owner.validation';

export const BUSINESS_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const optionalSafeHttpUrlSchema = z
  .string()
  .trim()
  .max(500, 'URL must not exceed 500 characters')
  .refine(
    (val) => {
      if (val.length === 0) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Enter a valid http:// or https:// URL' },
  )
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalNullablePhoneSchema = z
  .string()
  .trim()
  .max(32, 'Phone number must not exceed 32 characters')
  .refine((val) => val.length === 0 || (val.length >= 7 && /^[+0-9()\s-]+$/.test(val)), {
    message: 'Enter a valid phone number',
  })
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalNullableEmailSchema = z
  .string()
  .trim()
  .max(255, 'Email must not exceed 255 characters')
  .refine(
    (val) => val.length === 0 || z.string().email().safeParse(val).success,
    'Enter a valid email address',
  )
  .nullable()
  .optional()
  .transform((val) => (val && val.length > 0 ? val.toLowerCase() : null));

export const slugInputSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Business slug must be at least 3 characters')
  .max(80, 'Business slug must not exceed 80 characters')
  .regex(
    BUSINESS_SLUG_REGEX,
    'Slug may only contain lowercase letters, numbers, and single hyphens between words',
  );

export const businessAddressInputSchema = z
  .object({
    addressLine1: z.string().trim().min(2, 'Address line 1 is required').max(255),
    addressLine2: z
      .string()
      .trim()
      .max(255)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    city: z.string().trim().min(2, 'City is required').max(100),
    state: z.string().trim().min(2, 'State is required').max(100),
    country: z.string().trim().min(2, 'Country is required').max(100).default('India'),
    postalCode: z
      .string()
      .trim()
      .min(3, 'Postal code is required')
      .max(20, 'Postal code must not exceed 20 characters'),
    googleMapsUrl: optionalSafeHttpUrlSchema,
  })
  .strict();

export const createBusinessBodySchema = z
  .object({
    name: z.string().trim().min(2, 'Business name is required').max(160),
    slug: slugInputSchema.optional(),
    categoryId: z.string().uuid('Select a valid business category'),
    tagline: z
      .string()
      .trim()
      .max(180)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    description: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    email: optionalNullableEmailSchema,
    phone: optionalNullablePhoneSchema,
    whatsappNumber: optionalNullablePhoneSchema,
    websiteUrl: optionalSafeHttpUrlSchema,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code like INR or USD')
      .default('INR'),
    timezone: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .refine(isValidTimeZone, 'Select a valid IANA timezone identifier')
      .default('Asia/Kolkata'),
    defaultLanguage: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z]{2}(?:-[a-z]{2})?$/, 'Language must use ISO code like en or hi')
      .default('en'),
    address: businessAddressInputSchema,
    hours: z.array(businessHourSlotSchema).optional(),
    branding: businessBrandingInputSchema.optional(),
    owner: assignBusinessOwnerBodySchema,
    initialStatus: z.enum(['ACTIVE', 'INACTIVE']).default('ACTIVE'),
    publicationStatus: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
  })
  .strict()
  .refine(
    (data) => !(data.publicationStatus === 'PUBLISHED' && data.initialStatus === 'INACTIVE'),
    {
      message: 'A business cannot be published while its operational status is INACTIVE',
      path: ['publicationStatus'],
    },
  );

export const updateBusinessBodySchema = z
  .object({
    name: z.string().trim().min(2, 'Business name is required').max(160),
    slug: slugInputSchema.optional(),
    categoryId: z.string().uuid('Select a valid business category'),
    tagline: z
      .string()
      .trim()
      .max(180)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    description: z
      .string()
      .trim()
      .max(2000)
      .nullable()
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    email: optionalNullableEmailSchema,
    phone: optionalNullablePhoneSchema,
    whatsappNumber: optionalNullablePhoneSchema,
    websiteUrl: optionalSafeHttpUrlSchema,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, 'Currency must be a 3-letter ISO code like INR or USD')
      .default('INR'),
    timezone: z
      .string()
      .trim()
      .min(2)
      .max(64)
      .refine(isValidTimeZone, 'Select a valid IANA timezone identifier')
      .default('Asia/Kolkata'),
    defaultLanguage: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z]{2}(?:-[a-z]{2})?$/, 'Language must use ISO code like en or hi')
      .default('en'),
    address: businessAddressInputSchema.optional(),
  })
  .strict();

export const checkSlugQuerySchema = z
  .object({
    slug: z.string().trim().min(1, 'Slug query parameter is required').max(100),
    excludeBusinessId: z.string().uuid('Invalid business identifier').optional(),
  })
  .strict();

export const listBusinessesQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    search: z
      .string()
      .trim()
      .max(120)
      .optional()
      .transform((val) => (val && val.length > 0 ? val : undefined)),
    status: z.enum(['ALL', 'ACTIVE', 'INACTIVE', 'SUSPENDED']).default('ALL'),
    publicationStatus: z.enum(['ALL', 'DRAFT', 'PUBLISHED', 'UNPUBLISHED']).default('ALL'),
    categoryId: z.string().uuid().optional(),
    includeArchived: z
      .enum(['true', 'false'])
      .transform((val) => val === 'true')
      .default(false),
    sortBy: z.enum(['createdAt', 'name', 'updatedAt']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export const updateBusinessStatusBodySchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']),
    reason: z.string().trim().max(250).optional(),
  })
  .strict();

export const updateBusinessPublicationBodySchema = z
  .object({
    publicationStatus: z.enum(['DRAFT', 'PUBLISHED', 'UNPUBLISHED']),
  })
  .strict();

export const businessIdParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
  })
  .strict();

export const publicBusinessSlugParamsSchema = z
  .object({
    slug: slugInputSchema,
  })
  .strict();

export type CreateBusinessInput = z.infer<typeof createBusinessBodySchema>;
export type UpdateBusinessInput = z.infer<typeof updateBusinessBodySchema>;
export type ListBusinessesQuery = z.infer<typeof listBusinessesQuerySchema>;
