import { SOCIAL_PLATFORMS, type SocialPlatform } from '@snapscan/shared';
import { z } from 'zod';

const PLATFORM_ALLOWED_HOSTS: Partial<Record<SocialPlatform, readonly string[]>> = {
  INSTAGRAM: ['instagram.com'],
  FACEBOOK: ['facebook.com', 'fb.com'],
  YOUTUBE: ['youtube.com', 'youtu.be'],
  WHATSAPP: ['wa.me', 'api.whatsapp.com', 'whatsapp.com'],
  THREADS: ['threads.net', 'threads.com'],
  LINKEDIN: ['linkedin.com'],
  X: ['x.com', 'twitter.com'],
};

export function validatePlatformSafeUrl(
  rawUrl: string,
  platform: SocialPlatform,
): { valid: true; normalizedUrl: string } | { valid: false; message: string } {
  const trimmed = rawUrl.trim();
  const hasControlChar = Array.from(trimmed).some((ch) => {
    const code = ch.charCodeAt(0);
    return code < 32 || code === 127;
  });
  if (!trimmed || hasControlChar || /\s/.test(trimmed)) {
    return { valid: false, message: 'URL cannot be empty or contain spaces/control characters' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, message: 'Enter a valid URL starting with https:// or http://' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, message: 'Only http:// and https:// URLs are permitted' };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, message: 'URLs with embedded credentials are not allowed' };
  }

  const host = parsed.hostname.toLowerCase();
  if (!host) {
    return { valid: false, message: 'URL must contain a valid hostname' };
  }

  const allowedHosts = PLATFORM_ALLOWED_HOSTS[platform];
  if (allowedHosts) {
    const matchesHost = allowedHosts.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`),
    );
    if (!matchesHost) {
      return {
        valid: false,
        message: `${platform} links must point to an official domain (${allowedHosts.join(', ')})`,
      };
    }

    if (platform === 'WHATSAPP') {
      const pathDigits = parsed.pathname.replace(/\D/g, '');
      const queryPhone = (parsed.searchParams.get('phone') ?? '').replace(/\D/g, '');
      if (host === 'wa.me' && pathDigits.length < 7) {
        return {
          valid: false,
          message:
            'WhatsApp wa.me links must include a valid phone number path (e.g. https://wa.me/919876543210)',
        };
      }
      if (host !== 'wa.me' && queryPhone.length < 7 && pathDigits.length < 7) {
        return {
          valid: false,
          message: 'WhatsApp links must specify a valid recipient number',
        };
      }
    }
  }

  return { valid: true, normalizedUrl: parsed.toString() };
}

export const socialLinkBusinessParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
  })
  .strict();

export const socialLinkParamsSchema = z
  .object({
    businessId: z.string().uuid('Invalid business identifier'),
    linkId: z.string().uuid('Invalid social link identifier'),
  })
  .strict();

export const createSocialLinkBodySchema = z
  .object({
    platform: z.enum(SOCIAL_PLATFORMS),
    label: z.string().trim().min(1, 'Display label is required').max(80),
    url: z.string().trim().min(1, 'URL is required').max(500),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    isActive: z.boolean().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    const check = validatePlatformSafeUrl(data.url, data.platform);
    if (!check.valid) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: check.message,
        path: ['url'],
      });
    }
  });

export const updateSocialLinkBodySchema = z
  .object({
    platform: z.enum(SOCIAL_PLATFORMS).optional(),
    label: z.string().trim().min(1, 'Display label is required').max(80).optional(),
    url: z.string().trim().min(1, 'URL is required').max(500).optional(),
    sortOrder: z.number().int().min(0).max(1000).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'Provide at least one social link field to update',
  });

export const reorderSocialLinksBodySchema = z
  .object({
    orderedIds: z.array(z.string().uuid('Invalid social link identifier')).min(1).max(100),
  })
  .strict();

export type CreateSocialLinkInput = z.input<typeof createSocialLinkBodySchema>;
export type UpdateSocialLinkInput = z.input<typeof updateSocialLinkBodySchema>;
