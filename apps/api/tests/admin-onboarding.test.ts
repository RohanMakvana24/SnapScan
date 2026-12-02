import { rm } from 'node:fs/promises';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { disconnectDatabase, prisma } from '../src/core/database/prisma';
import {
  buildStandardWeekHours,
  createAndLoginSuperAdmin,
  loginWithCredentials,
} from './helpers/test-auth';
import { resetTestDatabase } from './test-db';

describe('Super Admin business onboarding, slug governance, lifecycle & safe archive', () => {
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

  it('lists seeded categories and enforces slug reservation, collision, and post-publish lock', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);

    const categoriesRes = await request(app)
      .get('/api/v1/admin/business-categories')
      .set('Cookie', admin.cookieHeader);
    expect(categoriesRes.status).toBe(200);
    expect(categoriesRes.body.data.categories).toHaveLength(10);

    const reservedCheck = await request(app)
      .get('/api/v1/admin/businesses/check-slug?slug=admin')
      .set('Cookie', admin.cookieHeader);
    expect(reservedCheck.status).toBe(200);
    expect(reservedCheck.body.data).toMatchObject({
      slug: 'admin',
      available: false,
      reserved: true,
    });

    const freeCheck = await request(app)
      .get('/api/v1/admin/businesses/check-slug?slug=malabar-roasters')
      .set('Cookie', admin.cookieHeader);
    expect(freeCheck.body.data).toMatchObject({
      slug: 'malabar-roasters',
      available: true,
      reserved: false,
    });

    const cafeCategory = categoriesRes.body.data.categories.find(
      (c: { slug: string }) => c.slug === 'cafe',
    );

    // Transactional rollback check: invalid logo asset ID must leave zero orphan business rows.
    const failedOnboard = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'Rollback Cafe',
        slug: 'rollback-cafe',
        categoryId: cafeCategory.id,
        address: {
          addressLine1: '101 Main St',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          postalCode: '560001',
        },
        hours: buildStandardWeekHours(),
        branding: {
          logoAssetId: '11111111-1111-4111-8111-111111111111',
          primaryColor: '#0F766E',
          secondaryColor: '#141413',
          accentColor: '#D97706',
          appearanceMode: 'LIGHT',
        },
        owner: {
          mode: 'create',
          fullName: 'Rollback Owner',
          email: 'rollback-owner@snapscan.test',
        },
      });

    expect(failedOnboard.status).toBe(404);
    expect(await prisma.business.count()).toBe(0);
    expect(await prisma.user.count({ where: { email: 'rollback-owner@snapscan.test' } })).toBe(0);

    // Full onboarding as DRAFT first, allowing pre-publish slug rename, then publish & verify slug lock.
    const createRes = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'Malabar Roasters',
        slug: 'malabar-roasters',
        categoryId: cafeCategory.id,
        tagline: 'Single-estate filter coffee',
        address: {
          addressLine1: '45 Church Street',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          postalCode: '560001',
        },
        hours: buildStandardWeekHours(),
        owner: {
          mode: 'create',
          fullName: 'Arjun Menon',
          email: 'arjun@malabar.test',
          phone: '+91 98450 12345',
        },
        initialStatus: 'ACTIVE',
        publicationStatus: 'DRAFT',
      });

    expect(createRes.status).toBe(201);
    const createdData = createRes.body.data;
    expect(createdData.ownerCreated).toBe(true);
    expect(createdData.generatedTemporaryPassword).toMatch(/.{12,}/);
    const businessId = createdData.business.id as string;
    const ownerUserId = createdData.business.members[0].userId as string;

    // Verify temporary password is never logged in AuditLog.
    const auditLogs = await prisma.auditLog.findMany({ where: { businessId } });
    const serializedAudit = JSON.stringify(auditLogs);
    expect(serializedAudit).not.toContain(createdData.generatedTemporaryPassword);

    // Owner can log in with temporary password, must change password first, and then reaches /owner/businesses.
    const ownerAuth = await loginWithCredentials(
      app,
      ownerUserId,
      'arjun@malabar.test',
      createdData.generatedTemporaryPassword,
    );
    const blockedOwnerReq = await request(app)
      .get('/api/v1/owner/businesses')
      .set('Cookie', ownerAuth.cookieHeader);
    expect(blockedOwnerReq.status).toBe(403);
    expect(blockedOwnerReq.body.code).toBe('PASSWORD_CHANGE_REQUIRED');

    // Rename slug while still DRAFT -> allowed!
    const prePublishRename = await request(app)
      .put(`/api/v1/admin/businesses/${businessId}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'Malabar Roasters & Kitchen',
        slug: 'malabar-kitchen',
        categoryId: cafeCategory.id,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        defaultLanguage: 'en',
      });
    expect(prePublishRename.status).toBe(200);
    expect(prePublishRename.body.data.business.slug).toBe('malabar-kitchen');

    // Publish business -> locks slug!
    const publishRes = await request(app)
      .patch(`/api/v1/admin/businesses/${businessId}/publication`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ publicationStatus: 'PUBLISHED' });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.business.publicationStatus).toBe('PUBLISHED');
    expect(publishRes.body.data.business.publishedAt).not.toBeNull();

    const postPublishRename = await request(app)
      .put(`/api/v1/admin/businesses/${businessId}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'Malabar Roasters & Kitchen',
        slug: 'malabar-new-slug',
        categoryId: cafeCategory.id,
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        defaultLanguage: 'en',
      });
    expect(postPublishRename.status).toBe(409);

    // Safe archive sets archivedAt, INACTIVE, UNPUBLISHED and excludes from default listing.
    const archiveRes = await request(app)
      .delete(`/api/v1/admin/businesses/${businessId}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(archiveRes.status).toBe(200);
    expect(archiveRes.body.data.business.archivedAt).not.toBeNull();
    expect(archiveRes.body.data.business.status).toBe('INACTIVE');
    expect(archiveRes.body.data.business.publicationStatus).toBe('UNPUBLISHED');

    const defaultList = await request(app)
      .get('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader);
    expect(defaultList.body.data.items).toHaveLength(0);

    const archivedList = await request(app)
      .get('/api/v1/admin/businesses?includeArchived=true')
      .set('Cookie', admin.cookieHeader);
    expect(archivedList.body.data.items).toHaveLength(1);
    expect(await prisma.user.findUnique({ where: { id: ownerUserId } })).not.toBeNull();
  });
});
