import { publicEnv } from '@/config/env';

let cachedApiOrigin: string | null = null;

function getApiOrigin(): string {
  if (!cachedApiOrigin) {
    cachedApiOrigin = new URL(publicEnv.NEXT_PUBLIC_API_URL).origin;
  }
  return cachedApiOrigin;
}

export function resolveMediaAssetUrl(url: string | null | undefined): string | null {
  if (!url) {
    return null;
  }
  if (/^https?:\/\//i.test(url)) {
    return url;
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`;
  return `${getApiOrigin()}${normalizedPath}`;
}

export function buildPublicBusinessUrl(slug: string): string {
  const cleanSlug = slug.trim().replace(/^\/+/, '');
  return `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '')}/b/${cleanSlug}`;
}
