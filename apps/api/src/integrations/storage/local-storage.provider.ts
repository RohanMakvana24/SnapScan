import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { BadRequestError, NotFoundError } from '../../core/errors/app-error';
import type {
  PutStorageObjectInput,
  PutStorageObjectResult,
  StorageProvider,
} from './storage.interface';

export function assertSafeStorageKey(storageKey: string): string {
  const normalized = storageKey.replaceAll('\\', '/').trim();
  if (
    !normalized ||
    normalized.startsWith('/') ||
    normalized.includes('..') ||
    normalized.includes('\0')
  ) {
    throw new BadRequestError('Invalid storage key');
  }

  if (!/^[a-z0-9/_-]+\.[a-z0-9]+$/i.test(normalized)) {
    throw new BadRequestError('Invalid storage key format');
  }

  return normalized;
}

export class LocalStorageProvider implements StorageProvider {
  public readonly providerName = 'local' as const;
  private readonly rootDirectory: string;

  constructor(localStoragePath: string) {
    this.rootDirectory = path.resolve(process.cwd(), localStoragePath);
  }

  private resolveSafeTarget(storageKey: string): string {
    const safeKey = assertSafeStorageKey(storageKey);
    const resolved = path.resolve(this.rootDirectory, safeKey);
    const relative = path.relative(this.rootDirectory, resolved);
    if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
      throw new BadRequestError('Resolved storage path escapes root directory');
    }
    return resolved;
  }

  public async putObject(input: PutStorageObjectInput): Promise<PutStorageObjectResult> {
    const targetPath = this.resolveSafeTarget(input.storageKey);
    await mkdir(path.dirname(targetPath), { recursive: true });
    await writeFile(targetPath, input.buffer, { flag: 'w' });

    return {
      provider: this.providerName,
      storageKey: input.storageKey,
      sizeBytes: input.buffer.length,
    };
  }

  public async deleteObject(storageKey: string): Promise<void> {
    const targetPath = this.resolveSafeTarget(storageKey);
    await rm(targetPath, { force: true });
  }

  public async readObject(storageKey: string): Promise<Buffer> {
    const targetPath = this.resolveSafeTarget(storageKey);
    try {
      return await readFile(targetPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new NotFoundError('Media file content was not found');
      }
      throw error;
    }
  }

  public getPublicUrl(asset: { id: string }): string {
    return `/api/v1/media/${asset.id}/content`;
  }
}
