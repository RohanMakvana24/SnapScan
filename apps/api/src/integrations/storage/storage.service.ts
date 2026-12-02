import { getEnv } from '../../config/env';
import { ServiceUnavailableError } from '../../core/errors/app-error';
import { LocalStorageProvider } from './local-storage.provider';
import { R2StorageProvider } from './r2-storage.provider';
import type { StorageProvider, StorageProviderName } from './storage.interface';

let cachedSignature: string | null = null;
let cachedProvider: StorageProvider | null = null;

function createProviderForName(name: StorageProviderName): StorageProvider {
  const env = getEnv();

  if (name === 'r2') {
    if (
      !env.R2_ACCOUNT_ID ||
      !env.R2_ACCESS_KEY_ID ||
      !env.R2_SECRET_ACCESS_KEY ||
      !env.R2_BUCKET_NAME ||
      !env.R2_PUBLIC_BASE_URL
    ) {
      throw new ServiceUnavailableError('Cloudflare R2 credentials are incomplete');
    }
    return new R2StorageProvider({
      accountId: env.R2_ACCOUNT_ID,
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
      bucketName: env.R2_BUCKET_NAME,
      publicBaseUrl: env.R2_PUBLIC_BASE_URL,
    });
  }

  return new LocalStorageProvider(env.LOCAL_STORAGE_PATH);
}

export function getStorageProvider(): StorageProvider {
  const env = getEnv();
  const signature = [
    env.STORAGE_PROVIDER,
    env.LOCAL_STORAGE_PATH,
    env.R2_ACCOUNT_ID ?? '',
    env.R2_BUCKET_NAME ?? '',
    env.R2_PUBLIC_BASE_URL ?? '',
  ].join('|');

  if (cachedProvider && cachedSignature === signature) {
    return cachedProvider;
  }

  cachedProvider = createProviderForName(env.STORAGE_PROVIDER);
  cachedSignature = signature;
  return cachedProvider;
}

export function resolveStorageUrl(asset: {
  id: string;
  provider: string;
  storageKey: string;
}): string {
  const env = getEnv();
  if (asset.provider === 'r2' && env.R2_PUBLIC_BASE_URL) {
    return `${env.R2_PUBLIC_BASE_URL.replace(/\/+$/, '')}/${asset.storageKey}`;
  }
  return `/api/v1/media/${asset.id}/content`;
}

export function getProviderByName(name: string): StorageProvider {
  if (name === 'r2') {
    return createProviderForName('r2');
  }
  return createProviderForName('local');
}
