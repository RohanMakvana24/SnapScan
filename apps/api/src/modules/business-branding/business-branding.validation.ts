import { z } from 'zod';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;

export const hexColorSchema = z
  .string()
  .trim()
  .regex(HEX_COLOR_REGEX, 'Color must be a 6-digit hex value like #0F766E')
  .transform((value) => value.toUpperCase());

export const businessBrandingInputSchema = z
  .object({
    logoAssetId: z.string().uuid('Invalid logo media asset identifier').nullable().optional(),
    coverAssetId: z.string().uuid('Invalid cover media asset identifier').nullable().optional(),
    primaryColor: hexColorSchema.default('#0F766E'),
    secondaryColor: hexColorSchema.default('#141413'),
    accentColor: hexColorSchema.default('#D97706'),
    appearanceMode: z.enum(['LIGHT', 'DARK', 'SYSTEM']).default('LIGHT'),
  })
  .strict();

export type BusinessBrandingInput = z.infer<typeof businessBrandingInputSchema>;
