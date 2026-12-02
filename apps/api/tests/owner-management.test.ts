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

describe('Business owner management, last-owner protection & credential resets', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('creates owners, blocks Super Admin assignment, enforces last-owner protection, and revokes sessions on suspend/reset', async () => {
    const app = createApp({ disableRateLimit: true });
    const admin = await createAndLoginSuperAdmin(app);
    const cafeCategory = await prisma.businessCategory.findFirstOrThrow({
      where: { slug: 'cafe' },
    });

    // Create two owners standalone.
    const createOwner1 = await request(app)
      .post('/api/v1/admin/owners')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        fullName: 'Priya Sharma',
        email: 'priya@owner.test',
        phone: '+91 98111 22233',
      });
    expect(createOwner1.status).toBe(201);
    const owner1Id = createOwner1.body.data.owner.id as string;
    const owner1TempPw = createOwner1.body.data.generatedTemporaryPassword as string;

    // Duplicate email rejected cleanly.
    const dupOwner = await request(app)
      .post('/api/v1/admin/owners')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        fullName: 'Duplicate Priya',
        email: 'PRIYA@owner.test',
      });
    expect(dupOwner.status).toBe(409);

    const createOwner2 = await request(app)
      .post('/api/v1/admin/owners')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        fullName: 'Rohan Desai',
        email: 'rohan@owner.test',
      });
    expect(createOwner2.status).toBe(201);
    const owner2Id = createOwner2.body.data.owner.id as string;

    // Onboard active business assigning owner1 (mode=existing).
    const bizRes = await request(app)
      .post('/api/v1/admin/businesses')
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        name: 'JOIE Salon Lounge',
        slug: 'joie-salon-lounge',
        categoryId: cafeCategory.id,
        address: {
          addressLine1: '18 Link Road',
          city: 'Mumbai',
          state: 'Maharashtra',
          country: 'India',
          postalCode: '400050',
        },
        hours: buildStandardWeekHours(),
        owner: {
          mode: 'existing',
          userId: owner1Id,
        },
        initialStatus: 'ACTIVE',
        publicationStatus: 'DRAFT',
      });
    expect(bizRes.status).toBe(201);
    expect(bizRes.body.data.ownerCreated).toBe(false);
    const businessId = bizRes.body.data.business.id as string;

    // Assigning a SUPER_ADMIN as business owner must fail.
    const assignAdminRes = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/owners`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        mode: 'existing',
        userId: admin.userId,
      });
    expect(assignAdminRes.status).toBe(409);

    // Removing last owner of ACTIVE business must fail with 409.
    const removeLastOwner = await request(app)
      .delete(`/api/v1/admin/businesses/${businessId}/owners/${owner1Id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(removeLastOwner.status).toBe(409);

    // Assign owner2, then removing owner1 succeeds.
    const assignOwner2 = await request(app)
      .post(`/api/v1/admin/businesses/${businessId}/owners`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({
        mode: 'existing',
        userId: owner2Id,
      });
    expect(assignOwner2.status).toBe(201);

    const removeOwner1 = await request(app)
      .delete(`/api/v1/admin/businesses/${businessId}/owners/${owner1Id}`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(removeOwner1.status).toBe(200);

    // Log in owner1, verify active session, then reset password and ensure session is revoked.
    const owner1Session = await loginWithCredentials(
      app,
      owner1Id,
      'priya@owner.test',
      owner1TempPw,
    );
    const activeMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', owner1Session.cookieHeader);
    expect(activeMe.status).toBe(200);

    const resetRes = await request(app)
      .post(`/api/v1/admin/owners/${owner1Id}/reset-password`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken);
    expect(resetRes.status).toBe(200);
    const newTempPw = resetRes.body.data.generatedTemporaryPassword as string;
    expect(newTempPw).not.toBe(owner1TempPw);

    // Old session immediately invalidated.
    const revokedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', owner1Session.cookieHeader);
    expect(revokedMe.status).toBe(401);

    // New login succeeds with reset password, then suspending owner revokes again.
    const owner1NewSession = await loginWithCredentials(
      app,
      owner1Id,
      'priya@owner.test',
      newTempPw,
    );
    const suspendRes = await request(app)
      .patch(`/api/v1/admin/owners/${owner1Id}/status`)
      .set('Cookie', admin.cookieHeader)
      .set('X-CSRF-Token', admin.csrfToken)
      .send({ status: 'SUSPENDED', reason: 'Verification pause' });
    expect(suspendRes.status).toBe(200);

    const suspendedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', owner1NewSession.cookieHeader);
    expect(suspendedMe.status).toBe(401);
  });
});
