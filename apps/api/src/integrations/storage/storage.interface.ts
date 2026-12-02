export type StorageProviderName = 'local' | 'r2';

export interface PutStorageObjectInput {
  storageKey: string;
  buffer: Buffer;
  mimeType: string;
  cacheControl?: string;
}

export interface PutStorageObjectResult {
  provider: StorageProviderName;
  storageKey: string;
  sizeBytes: number;
}

export interface StorageProvider {
  readonly providerName: StorageProviderName;
  putObject(input: PutStorageObjectInput): Promise<PutStorageObjectResult>;
  deleteObject(storageKey: string): Promise<void>;
  readObject(storageKey: string): Promise<Buffer>;
  getPublicUrl(asset: { id: string; provider: string; storageKey: string }): string;
}
