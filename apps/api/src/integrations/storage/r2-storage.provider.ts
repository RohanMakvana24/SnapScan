import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { NotFoundError, ServiceUnavailableError } from '../../core/errors/app-error';
import { assertSafeStorageKey } from './local-storage.provider';
import type {
  PutStorageObjectInput,
  PutStorageObjectResult,
  StorageProvider,
} from './storage.interface';

export interface R2StorageConfig {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicBaseUrl: string;
}

export class R2StorageProvider implements StorageProvider {
  public readonly providerName = 'r2' as const;
  private readonly client: S3Client;
  private readonly bucketName: string;
  private readonly publicBaseUrl: string;

  constructor(config: R2StorageConfig) {
    this.bucketName = config.bucketName;
    this.publicBaseUrl = config.publicBaseUrl.replace(/\/+$/, '');
    this.client = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  public async putObject(input: PutStorageObjectInput): Promise<PutStorageObjectResult> {
    const safeKey = assertSafeStorageKey(input.storageKey);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: safeKey,
        Body: input.buffer,
        ContentType: input.mimeType,
        CacheControl: input.cacheControl ?? 'public, max-age=31536000, immutable',
      }),
    );

    return {
      provider: this.providerName,
      storageKey: safeKey,
      sizeBytes: input.buffer.length,
    };
  }

  public async deleteObject(storageKey: string): Promise<void> {
    const safeKey = assertSafeStorageKey(storageKey);
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: safeKey,
      }),
    );
  }

  public async readObject(storageKey: string): Promise<Buffer> {
    const safeKey = assertSafeStorageKey(storageKey);
    const response = await this.client.send(
      new GetObjectCommand({
        Bucket: this.bucketName,
        Key: safeKey,
      }),
    );

    if (!response.Body) {
      throw new NotFoundError('Media file content was not found');
    }

    const bytes = await response.Body.transformToByteArray();
    return Buffer.from(bytes);
  }

  public getPublicUrl(asset: { storageKey: string }): string {
    const safeKey = assertSafeStorageKey(asset.storageKey);
    return `${this.publicBaseUrl}/${safeKey}`;
  }

  public assertConfigured(): void {
    if (!this.bucketName || !this.publicBaseUrl) {
      throw new ServiceUnavailableError('R2 object storage is not properly configured');
    }
  }
}
