# SnapScan Media Upload & Storage Architecture

## Provider Abstraction

Storage drivers live in [apps/api/src/integrations/storage/](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/integrations/storage/storage.service.ts) behind a shared `StorageProvider` interface:

- **Development / Local (`STORAGE_PROVIDER=local`):** Stores sanitized objects under `LOCAL_STORAGE_PATH` with path-traversal guards and serves them through `GET /api/v1/media/:assetId/content`.
- **Production (`STORAGE_PROVIDER=r2`):** Uses `@aws-sdk/client-s3` against Cloudflare R2 S3-compatible endpoints. Startup Zod validation (`env.ts`) requires `STORAGE_PROVIDER=r2` and all `R2_*` variables in `NODE_ENV=production`.

## Upload Security & Sanitization Pipeline

Implemented in [media.service.ts](file:///home/rohanmakwana/Desktop/crons/snapscan/apps/api/src/modules/media/media.service.ts):

1. Super Admin RBAC, CSRF protection, and dedicated upload rate limiting (`UPLOAD_RATE_LIMIT_*`).
2. Multer memory storage capped at `MAX_IMAGE_SIZE_MB` (default 5 MB).
3. Actual binary **magic-byte verification** (`JPEG`, `PNG`, `WebP` only — rejects disguised SVGs/scripts).
4. Sharp processing with pixel ceiling (`25,000,000` pixels), dimension bounding (`1024×1024` for `BUSINESS_LOGO`, `1920×1080` for `BUSINESS_COVER`), EXIF/metadata stripping, and alpha transparency preservation for PNG/WebP.
5. `PENDING` uploads transition to `ACTIVE` when linked in `business_brandings`; unlinked `PENDING` uploads older than 24h can be purged safely via `cleanupExpiredPendingAssets()`. Actively referenced assets cannot be deleted (`409 Conflict`).
6. `GET /api/v1/media/:assetId/content` allows public access only when the asset is `ACTIVE` and attached to an `ACTIVE`, `PUBLISHED`, non-archived business; draft/pending/restricted assets require Super Admin or owning active Business Owner credentials.
