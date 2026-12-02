import express from 'express';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { disconnectDatabase, prisma } from '../src/core/database/prisma';
import { AUTH_COOKIES } from '../src/core/security/cookies';
import { hashPassword } from '../src/core/security/password';
import { scopeToTenant } from '../src/core/tenant/tenant-access';
import {
  authenticate,
  requireActiveBusiness,
  requireBusinessAccess,
  requireBusinessOwner,
  requireSuperAdmin,
} from '../src/middlewares/auth.middleware';
import { errorHandlerMiddleware } from '../src/middlewares/error-handler';
import { requestIdMiddleware } from '../src/middlewares/request-id';
import { resetTestDatabase } from './test-db';

function extractAccessCookie(setCookie: string[] | string | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const access = list.find((c) => c.startsWith(`${AUTH_COOKIES.ACCESS_TOKEN}=`));
  return access ? access.split(';')[0]! : '';
}

function createProtectedHarness() {
  const harness = express();
  harness.use(requestIdMiddleware);
  harness.use(cookieParser());

  harness.get('/admin-only', authenticate, requireSuperAdmin, (_req, res) => {
    res.json({ ok: true, area: 'admin' });
  });

  harness.get('/owner-only', authenticate, requireBusinessOwner, (_req, res) => {
    res.json({ ok: true, area: 'owner' });
  });

  harness.get(
    '/businesses/:businessId/private',
    authenticate,
    requireBusinessAccess({ requireActive: true }),
    requireActiveBusiness,
    (req, res) => {
      res.json({
        ok: true,
        business: req.business,
        scopedWhere: scopeToTenant(req.business!.id, { archived: false }),
      });
    },
  );

  harness.use(errorHandlerMiddleware);
  return harness;
}

describe('RBAC, multi-tenant isolation, and suspended user/business enforcement', () => {
  const password = 'TenantSecurityPassword#2026';

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('enforces role permissions and isolates TeaStreet Cafe vs JOIE Salon across owners', async () => {
    const authApp = createApp({ disableRateLimit: true });
    const protectedApp = createProtectedHarness();
    const passwordHash = await hashPassword(password);

    const [superAdmin, ownerA, ownerB] = await Promise.all([
      prisma.user.create({
        data: {
          fullName: 'Super Admin',
          email: 'admin@snapscan.test',
          passwordHash,
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'Owner TeaStreet',
          email: 'owner.a@teastreet.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
        },
      }),
      prisma.user.create({
        data: {
          fullName: 'Owner JOIE',
          email: 'owner.b@joiesalon.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
        },
      }),
    ]);

    const [teaStreet, joieSalon, suspendedSalon] = await Promise.all([
      prisma.business.create({
        data: { name: 'TeaStreet Cafe', slug: 'teastreet-cafe', status: 'ACTIVE' },
      }),
      prisma.business.create({
        data: { name: 'JOIE Salon', slug: 'joie-salon', status: 'ACTIVE' },
      }),
      prisma.business.create({
        data: { name: 'Paused Studio', slug: 'paused-studio', status: 'SUSPENDED' },
      }),
    ]);

    await prisma.businessMember.createMany({
      data: [
        { businessId: teaStreet.id, userId: ownerA.id },
        { businessId: suspendedSalon.id, userId: ownerA.id },
        { businessId: joieSalon.id, userId: ownerB.id },
      ],
    });

    const [adminLogin, ownerALogin, ownerBLogin] = await Promise.all([
      request(authApp).post('/api/v1/auth/login').send({ email: superAdmin.email, password }),
      request(authApp).post('/api/v1/auth/login').send({ email: ownerA.email, password }),
      request(authApp).post('/api/v1/auth/login').send({ email: ownerB.email, password }),
    ]);

    const adminCookie = extractAccessCookie(adminLogin.headers['set-cookie']);
    const ownerACookie = extractAccessCookie(ownerALogin.headers['set-cookie']);
    const ownerBCookie = extractAccessCookie(ownerBLogin.headers['set-cookie']);

    // Role checks
    await request(protectedApp).get('/admin-only').set('Cookie', adminCookie).expect(200);
    await request(protectedApp).get('/admin-only').set('Cookie', ownerACookie).expect(403);
    await request(protectedApp).get('/owner-only').set('Cookie', ownerACookie).expect(200);
    await request(protectedApp).get('/owner-only').set('Cookie', adminCookie).expect(403);

    // Owner A accesses TeaStreet Cafe -> 200
    const allowedTeaStreet = await request(protectedApp)
      .get(`/businesses/${teaStreet.id}/private`)
      .set('Cookie', ownerACookie);
    expect(allowedTeaStreet.status).toBe(200);
    expect(allowedTeaStreet.body.business.slug).toBe('teastreet-cafe');
    expect(allowedTeaStreet.body.scopedWhere).toEqual({
      businessId: teaStreet.id,
      archived: false,
    });

    // Owner A attempts cross-tenant IDOR on JOIE Salon -> 403 + audit log
    const crossTenantRes = await request(protectedApp)
      .get(`/businesses/${joieSalon.id}/private`)
      .set('Cookie', ownerACookie);
    expect(crossTenantRes.status).toBe(403);

    const deniedAudit = await prisma.auditLog.findFirst({
      where: { actorId: ownerA.id, action: 'AUTH_ACCESS_DENIED', entityId: joieSalon.id },
    });
    expect(deniedAudit).not.toBeNull();

    // Owner B cannot access TeaStreet Cafe -> 403
    await request(protectedApp)
      .get(`/businesses/${teaStreet.id}/private`)
      .set('Cookie', ownerBCookie)
      .expect(403);

    // Owner A cannot access suspended business -> 403
    await request(protectedApp)
      .get(`/businesses/${suspendedSalon.id}/private`)
      .set('Cookie', ownerACookie)
      .expect(403);

    // Super Admin authorized cross-business access on active business -> 200
    await request(protectedApp)
      .get(`/businesses/${joieSalon.id}/private`)
      .set('Cookie', adminCookie)
      .expect(200);

    // Suspending Owner A mid-session blocks protected API calls immediately
    await prisma.user.update({
      where: { id: ownerA.id },
      data: { status: 'SUSPENDED' },
    });

    await request(protectedApp)
      .get(`/businesses/${teaStreet.id}/private`)
      .set('Cookie', ownerACookie)
      .expect(403);
  });
});
