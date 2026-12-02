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

describe('Owner multi-tenant read API & unauthenticated public profile boundaries', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('isolates owner business endpoints across tenants and restricts public profile to ACTIVE + PUBLISHED + non-archived businesses', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);
    const cafeCategory = await prisma.businessCategory.findFirstOrThrow({
      where: { slug: 'cafe' },
    });

    const createBizA = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'TeaStreet Cafe',
        slug: 'teastreet-cafe',
        categoryId: cafeCategory.id,
        tagline: 'Assam chai & sourdough',
        address: {
          addressLine1: '10 Park Street',
          city: 'Kolkata',
          state: 'West Bengal',
          country: 'India',
          postalCode: '700016',
        },
        hours: buildStandardWeekHours(),
        owner: {
          mode: 'create',
          fullName: 'Owner A',
          email: 'ownera@teastreet.test',
        },
        initialStatus: 'ACTIVE',
        publicationStatus: 'PUBLISHED',
      });
    expect(createBizA.status).toBe(201);
    const bizAId = createBizA.body.data.business.id as string;
    const ownerAId = createBizA.body.data.business.members[0].userId as string;
    const ownerAPw = createBizA.body.data.generatedTemporaryPassword as string;

    const createBizB = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'Secret Draft Bistro',
        slug: 'secret-draft-bistro',
        categoryId: cafeCategory.id,
        address: {
          addressLine1: '90 MG Road',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          postalCode: '411001',
        },
        hours: buildStandardWeekHours(),
        owner: {
          mode: 'create',
          fullName: 'Owner B',
          email: 'ownerb@bistro.test',
        },
        initialStatus: 'ACTIVE',
        publicationStatus: 'DRAFT',
      });
    expect(createBizB.status).toBe(201);
    const bizBId = createBizB.body.data.business.id as string;

    // Owner A clears mandatory password change then reads Owner endpoints.
    let ownerASession = await loginWithCredentials(
      app,
      ownerAId,
      'ownera@teastreet.test',
      ownerAPw,
    );
    const changePw = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', ownerASession.cookieHeader)
      .set('X-CSRF-Token', ownerASession.csrfToken)
      .send({
        currentPassword: ownerAPw,
        newPassword: 'OwnerANewSecurePass#2026',
      });
    expect(changePw.status).toBe(200);
    ownerASession = await loginWithCredentials(
      app,
      ownerAId,
      'ownera@teastreet.test',
      'OwnerANewSecurePass#2026',
    );

    const listMine = await request(app)
      .get('/api/v1/owner/businesses')
      .set('Cookie', ownerASession.cookieHeader);
    expect(listMine.status).toBe(200);
    expect(listMine.body.data.businesses).toHaveLength(1);
    expect(listMine.body.data.businesses[0].id).toBe(bizAId);

    // Owner A can view Business A, blocked from Business B with 403.
    const ownDetail = await request(app)
      .get(`/api/v1/owner/businesses/${bizAId}`)
      .set('Cookie', ownerASession.cookieHeader);
    expect(ownDetail.status).toBe(200);
    expect(ownDetail.body.data.business.address.city).toBe('Kolkata');

    const crossTenant = await request(app)
      .get(`/api/v1/owner/businesses/${bizBId}`)
      .set('Cookie', ownerASession.cookieHeader);
    expect(crossTenant.status).toBe(403);

    // Public profile: published active bizA visible without auth, never exposes owner accounts.
    const publicA = await request(app).get('/api/v1/public/businesses/teastreet-cafe');
    expect(publicA.status).toBe(200);
    const serializedPublic = JSON.stringify(publicA.body.data.business);
    expect(publicA.body.data.business.name).toBe('TeaStreet Cafe');
    expect(serializedPublic).not.toContain('ownera@teastreet.test');
    expect(serializedPublic).not.toContain('Owner A');

    // Draft bizB is 404 publicly.
    const publicDraft = await request(app).get('/api/v1/public/businesses/secret-draft-bistro');
    expect(publicDraft.status).toBe(404);

    // Suspend bizA -> both owner detail (403) and public profile (404) are blocked.
    await request(app)
      .patch(`/api/v1/admin/businesses/${bizAId}/status`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'SUSPENDED' });

    const suspendedOwner = await request(app)
      .get(`/api/v1/owner/businesses/${bizAId}`)
      .set('Cookie', ownerASession.cookieHeader);
    expect(suspendedOwner.status).toBe(403);

    const suspendedPublic = await request(app).get('/api/v1/public/businesses/teastreet-cafe');
    expect(suspendedPublic.status).toBe(404);
  });
});
