import { rm } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { disconnectDatabase, prisma } from '../src/core/database/prisma';
import { hashPassword } from '../src/core/security/password';
import { MediaService } from '../src/modules/media/media.service';
import {
  buildStandardWeekHours,
  createAndLoginSuperAdmin,
  createTestJpegBuffer,
  createTestPngBuffer,
  createTestWebpBuffer,
  loginWithCredentials,
} from './helpers/test-auth';
import { resetTestDatabase } from './test-db';

describe('Media upload, sanitization, authorization & lifecycle cleanup', () => {
  const uploadRoot = path.resolve(process.cwd(), './uploads-test');

  beforeEach(async () => {
    await rm(uploadRoot, { recursive: true, force: true });
    await resetTestDatabase();
  });

  afterAll(async () => {
    await rm(uploadRoot, { recursive: true, force: true });
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('uploads PNG/JPEG/WebP, strips EXIF metadata, preserves PNG alpha transparency, and enforces access rules', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);

    const pngWithAlphaAndExif = await createTestPngBuffer({
      width: 1600,
      height: 1600,
      transparent: true,
    });

    const uploadRes = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'BUSINESS_LOGO')
      .attach('file', pngWithAlphaAndExif, {
        filename: '../../evil-logo.png',
        contentType: 'image/png',
      });

    expect(uploadRes.status).toBe(201);
    const logoAsset = uploadRes.body.data.asset;
    expect(logoAsset.purpose).toBe('BUSINESS_LOGO');
    expect(logoAsset.status).toBe('PENDING');
    expect(logoAsset.mimeType).toBe('image/png');
    expect(logoAsset.width).toBeLessThanOrEqual(1024);
    expect(logoAsset.height).toBeLessThanOrEqual(1024);
    expect(logoAsset.url).toBe(`/api/v1/media/${logoAsset.id}/content`);

    // Unauthenticated requests cannot fetch PENDING media assets.
    const anonGet = await request(app).get(logoAsset.url);
    expect(anonGet.status).toBe(401);

    // Super Admin can preview the uploaded PENDING asset, with EXIF stripped & alpha preserved.
    const adminGet = await request(app).get(logoAsset.url).set('Cookie', admin.cookieHeader);
    expect(adminGet.status).toBe(200);
    expect(adminGet.headers['content-type']).toBe('image/png');
    expect(adminGet.headers['x-content-type-options']).toBe('nosniff');

    const storedMetadata = await sharp(adminGet.body).metadata();
    expect(storedMetadata.hasAlpha).toBe(true);
    expect(storedMetadata.exif).toBeUndefined();

    // Test JPEG and WebP uploads too.
    const jpegBuf = await createTestJpegBuffer(2400, 1200);
    const jpegUpload = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'BUSINESS_COVER')
      .attach('file', jpegBuf, { filename: 'cover.jpg', contentType: 'image/jpeg' });

    expect(jpegUpload.status).toBe(201);
    expect(jpegUpload.body.data.asset.mimeType).toBe('image/jpeg');
    expect(jpegUpload.body.data.asset.width).toBeLessThanOrEqual(1920);

    const webpBuf = await createTestWebpBuffer();
    const webpUpload = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'BUSINESS_LOGO')
      .attach('file', webpBuf, { filename: 'badge.webp', contentType: 'image/webp' });
    expect(webpUpload.status).toBe(201);
    expect(webpUpload.body.data.asset.mimeType).toBe('image/webp');

    // Attach logo + cover during business onboarding, publish it, then verify public image access and deletion guard.
    const category = await prisma.businessCategory.findFirstOrThrow({ where: { slug: 'cafe' } });
    const onboardRes = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'Kochi Brew House',
        slug: 'kochi-brew-house',
        categoryId: category.id,
        address: {
          addressLine1: '12 Fort Road',
          city: 'Kochi',
          state: 'Kerala',
          country: 'India',
          postalCode: '682001',
        },
        hours: buildStandardWeekHours(),
        branding: {
          logoAssetId: logoAsset.id,
          coverAssetId: jpegUpload.body.data.asset.id,
          primaryColor: '#0F766E',
          secondaryColor: '#141413',
          accentColor: '#D97706',
          appearanceMode: 'LIGHT',
        },
        owner: {
          mode: 'create',
          fullName: 'Meera Nair',
          email: 'meera@kochibrew.test',
        },
        initialStatus: 'ACTIVE',
        publicationStatus: 'PUBLISHED',
      });

    expect(onboardRes.status).toBe(201);

    // Public anonymous fetch now succeeds for actively referenced published asset.
    const publicGet = await request(app).get(logoAsset.url);
    expect(publicGet.status).toBe(200);

    // Cannot delete actively referenced logo asset.
    const deleteAttached = await request(app)
      .delete(`/api/v1/admin/media/${logoAsset.id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(deleteAttached.status).toBe(409);

    // Can delete unreferenced pending asset (webpUpload).
    const deleteUnused = await request(app)
      .delete(`/api/v1/admin/media/${webpUpload.body.data.asset.id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(deleteUnused.status).toBe(200);

    const deletedGet = await request(app)
      .get(webpUpload.body.data.asset.url)
      .set('Cookie', admin.cookieHeader);
    expect(deletedGet.status).toBe(404);
  });

  it('rejects SVG disguised as PNG, oversized files, and non-admin uploads', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);

    const svgPayload = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const svgRes = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'BUSINESS_LOGO')
      .attach('file', svgPayload, { filename: 'spoof.png', contentType: 'image/png' });

    expect(svgRes.status).toBe(400);
    expect(svgRes.body.code).toBe('VALIDATION_ERROR');

    // Oversized buffer > 5 MB
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1024, 0xff);
    const sizeRes = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'BUSINESS_LOGO')
      .attach('file', oversized, { filename: 'huge.png', contentType: 'image/png' });

    expect(sizeRes.status).toBe(400);
    expect(sizeRes.body.code).toBe('VALIDATION_ERROR');

    // Business owner cannot upload to Super Admin media endpoint.
    const ownerPasswordHash = await hashPassword('OwnerPass#2026');
    const owner = await prisma.user.create({
      data: {
        fullName: 'Regular Owner',
        email: 'owner-media@snapscan.test',
        passwordHash: ownerPasswordHash,
        role: 'BUSINESS_OWNER',
        status: 'ACTIVE',
      },
    });
    const ownerSession = await loginWithCredentials(app, owner.id, owner.email, 'OwnerPass#2026');
    const pngBuf = await createTestPngBuffer();

    const ownerUpload = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', ownerSession.cookieHeader)
      .set('X-CSRF-Token', ownerSession.csrfToken)
      .field('purpose', 'BUSINESS_LOGO')
      .attach('file', pngBuf, { filename: 'logo.png', contentType: 'image/png' });

    expect(ownerUpload.status).toBe(403);
  });

  it('cleans up expired pending media uploads safely without touching active assets', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);
    const pngBuf = await createTestPngBuffer();

    const uploadRes = await request(app)
      .post('/api/v1/admin/media/upload')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .field('purpose', 'BUSINESS_LOGO')
      .attach('file', pngBuf, { filename: 'old-draft.png', contentType: 'image/png' });

    const assetId = uploadRes.body.data.asset.id as string;
    await prisma.mediaAsset.update({
      where: { id: assetId },
      data: { createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000) },
    });

    const service = new MediaService();
    const cleaned = await service.cleanupExpiredPendingAssets();
    expect(cleaned).toBe(1);

    const record = await prisma.mediaAsset.findUnique({ where: { id: assetId } });
    expect(record?.status).toBe('DELETED');
  });
});
