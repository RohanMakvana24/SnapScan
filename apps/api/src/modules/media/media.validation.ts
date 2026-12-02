import { z } from 'zod';

export const uploadMediaBodySchema = z
  .object({
    purpose: z
      .enum(['BUSINESS_LOGO', 'BUSINESS_COVER', 'MENU_CATEGORY_IMAGE', 'MENU_ITEM_IMAGE'])
      .default('BUSINESS_LOGO'),
    businessId: z.string().uuid('Invalid business identifier').optional(),
    uploadSessionId: z.string().uuid('Invalid upload session identifier').optional(),
  })
  .strict();

export const mediaAssetIdParamsSchema = z
  .object({
    assetId: z.string().uuid('Invalid media asset identifier'),
  })
  .strict();
