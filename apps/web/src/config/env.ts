import { z } from 'zod';

const isHttpUrl = (value: string): boolean => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_NAME: z.string().trim().min(1, 'NEXT_PUBLIC_APP_NAME is required'),
  NEXT_PUBLIC_APP_URL: z
    .string()
    .trim()
    .min(1, 'NEXT_PUBLIC_APP_URL is required')
    .refine(isHttpUrl, 'NEXT_PUBLIC_APP_URL must be a valid http:// or https:// URL'),
  NEXT_PUBLIC_API_URL: z
    .string()
    .trim()
    .min(1, 'NEXT_PUBLIC_API_URL is required')
    .refine(isHttpUrl, 'NEXT_PUBLIC_API_URL must be a valid http:// or https:// URL'),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

function loadPublicEnv(): PublicEnv {
  // Static property reads are required so Next.js inlines NEXT_PUBLIC_* into client bundles.
  const raw = {
    NEXT_PUBLIC_APP_NAME: process.env.NEXT_PUBLIC_APP_NAME,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  };

  const result = publicEnvSchema.safeParse(raw);
  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('\n');
    throw new Error(`[snapscan-web] Invalid public environment configuration:\n${formatted}`);
  }

  return result.data;
}

export const publicEnv = loadPublicEnv();
