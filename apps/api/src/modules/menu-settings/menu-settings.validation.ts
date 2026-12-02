import { DEFAULT_MENU_VIEWS } from '@snapscan/shared';
import { z } from 'zod';

export const menuSettingsBusinessParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
  })
  .strict();

export const updateMenuSettingsBodySchema = z
  .object({
    showProductImages: z.boolean(),
    showDescriptions: z.boolean(),
    showDietaryIndicators: z.boolean(),
    showUnavailableItems: z.boolean(),
    showFeaturedItems: z.boolean(),
    showSocialLinks: z.boolean(),
    defaultMenuView: z.enum(DEFAULT_MENU_VIEWS),
  })
  .strict();

export type UpdateMenuSettingsInput = z.infer<typeof updateMenuSettingsBodySchema>;
