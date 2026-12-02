import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { resetEnvCache } from '../src/config/env';
import { disconnectDatabase, prisma } from '../src/core/database/prisma';
import { AUTH_COOKIES } from '../src/core/security/cookies';
import { hashPassword } from '../src/core/security/password';
import { bootstrapSuperAdmin } from '../src/scripts/bootstrap-admin';
import { resetTestDatabase } from './test-db';

function parseCookies(setCookieHeader: string[] | string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!setCookieHeader) return result;
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const raw of list) {
    const firstPart = raw.split(';')[0] ?? '';
    const eqIndex = firstPart.indexOf('=');
    if (eqIndex > 0) {
      const name = firstPart.slice(0, eqIndex).trim();
      const val = firstPart.slice(eqIndex + 1).trim();
      result[name] = decodeURIComponent(val);
    }
  }
  return result;
}

function cookieHeader(cookies: Record<string, string>, names: string[]): string {
  return names
    .filter((name) => Boolean(cookies[name]))
    .map((name) => `${name}=${encodeURIComponent(cookies[name]!)}`)
    .join('; ');
}

describe('Authentication lifecycle, rotation, reuse detection, CSRF & rate limiting', () => {
  const validPassword = 'SuperSecurePassword#2026';

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await disconnectDatabase();
  });

  it('bootstraps a Super Admin via CLI helper once and prevents duplicate bootstrap admins', async () => {
    const admin = await bootstrapSuperAdmin(
      {
        fullName: 'Primary Admin',
        email: 'Admin@SnapScan.local',
        password: validPassword,
      },
      prisma,
    );

    expect(admin.email).toBe('admin@snapscan.local');

    await expect(
      bootstrapSuperAdmin(
        {
          fullName: 'Second Admin',
          email: 'second@snapscan.local',
          password: validPassword,
        },
        prisma,
      ),
    ).rejects.toThrow(/already exists/i);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'ADMIN_BOOTSTRAPPED', entityId: admin.id },
    });
    expect(audit).not.toBeNull();
  });

  it('authenticates active users, sets HttpOnly cookies, exposes /me without passwordHash, and rejects invalid/inactive/suspended accounts', async () => {
    const app = createApp({ disableRateLimit: true });
    const passwordHash = await hashPassword(validPassword);

    await prisma.user.createMany({
      data: [
        {
          fullName: 'Active Owner',
          email: 'owner@teastreet.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
        },
        {
          fullName: 'Suspended Owner',
          email: 'suspended@teastreet.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'SUSPENDED',
        },
        {
          fullName: 'Inactive Owner',
          email: 'inactive@teastreet.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'INACTIVE',
        },
      ],
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@teastreet.test', password: validPassword });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
    expect(loginRes.body.data.user.email).toBe('owner@teastreet.test');
    expect(loginRes.body.data.user.passwordHash).toBeUndefined();

    const setCookies = loginRes.headers['set-cookie'] as unknown as string[];
    const accessCookieSpec = setCookies.find((c) => c.startsWith(`${AUTH_COOKIES.ACCESS_TOKEN}=`));
    const refreshCookieSpec = setCookies.find((c) =>
      c.startsWith(`${AUTH_COOKIES.REFRESH_TOKEN}=`),
    );
    expect(accessCookieSpec).toContain('HttpOnly');
    expect(accessCookieSpec).toContain('Path=/');
    expect(refreshCookieSpec).toContain('HttpOnly');
    expect(refreshCookieSpec).toContain('Path=/api/v1/auth');

    const cookies = parseCookies(setCookies);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader(cookies, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]));

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('owner@teastreet.test');
    expect(meRes.body.data.user.passwordHash).toBeUndefined();

    const wrongPass = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'owner@teastreet.test', password: 'WrongPassword1234!' });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.message).toBe('Invalid email or password');

    const missingEmail = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@teastreet.test', password: validPassword });
    expect(missingEmail.status).toBe(401);
    expect(missingEmail.body.message).toBe('Invalid email or password');

    const suspendedRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'suspended@teastreet.test', password: validPassword });
    expect(suspendedRes.status).toBe(401);
    expect(suspendedRes.body.message).toBe('Invalid email or password');

    const inactiveRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'inactive@teastreet.test', password: validPassword });
    expect(inactiveRes.status).toBe(401);
    expect(inactiveRes.body.message).toBe('Invalid email or password');
  });

  it('rotates refresh tokens, detects token reuse and revokes token family, and handles concurrent refresh safely', async () => {
    const app = createApp({ disableRateLimit: true });
    const passwordHash = await hashPassword(validPassword);

    const user = await prisma.user.create({
      data: {
        fullName: 'Cafe Owner',
        email: 'cafe@snapscan.test',
        passwordHash,
        role: 'BUSINESS_OWNER',
        status: 'ACTIVE',
      },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'cafe@snapscan.test', password: validPassword });

    const initialCookies = parseCookies(loginRes.headers['set-cookie']);

    // CSRF protection rejects refresh without X-CSRF-Token header
    const missingCsrf = await request(app)
      .post('/api/v1/auth/refresh')
      .set(
        'Cookie',
        cookieHeader(initialCookies, [AUTH_COOKIES.REFRESH_TOKEN, AUTH_COOKIES.CSRF_TOKEN]),
      );
    expect(missingCsrf.status).toBe(403);
    expect(missingCsrf.body.code).toBe('CSRF_INVALID');

    // Concurrent refresh race with identical initial token -> exactly 1 succeeds, 1 fails cleanly
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/auth/refresh')
        .set(
          'Cookie',
          cookieHeader(initialCookies, [AUTH_COOKIES.REFRESH_TOKEN, AUTH_COOKIES.CSRF_TOKEN]),
        )
        .set('X-CSRF-Token', initialCookies[AUTH_COOKIES.CSRF_TOKEN]!),
      request(app)
        .post('/api/v1/auth/refresh')
        .set(
          'Cookie',
          cookieHeader(initialCookies, [AUTH_COOKIES.REFRESH_TOKEN, AUTH_COOKIES.CSRF_TOKEN]),
        )
        .set('X-CSRF-Token', initialCookies[AUTH_COOKIES.CSRF_TOKEN]!),
    ]);

    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 401]);

    const winnerRes = r1.status === 200 ? r1 : r2;
    const rotatedCookies = parseCookies(winnerRes.headers['set-cookie']);
    expect(rotatedCookies[AUTH_COOKIES.REFRESH_TOKEN]).toBeDefined();
    expect(rotatedCookies[AUTH_COOKIES.REFRESH_TOKEN]).not.toBe(
      initialCookies[AUTH_COOKIES.REFRESH_TOKEN],
    );

    // Replaying the already-rotated initial token triggers reuse detection & revokes family/session
    const replayRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set(
        'Cookie',
        cookieHeader(initialCookies, [AUTH_COOKIES.REFRESH_TOKEN, AUTH_COOKIES.CSRF_TOKEN]),
      )
      .set('X-CSRF-Token', initialCookies[AUTH_COOKIES.CSRF_TOKEN]!);

    expect(replayRes.status).toBe(401);

    const reuseAudit = await prisma.auditLog.findFirst({
      where: { actorId: user.id, action: 'AUTH_TOKEN_REUSE_DETECTED' },
    });
    expect(reuseAudit).not.toBeNull();

    // The previously rotated legitimate token is now ALSO invalidated because family was revoked
    const afterRevokeRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set(
        'Cookie',
        cookieHeader(rotatedCookies, [AUTH_COOKIES.REFRESH_TOKEN, AUTH_COOKIES.CSRF_TOKEN]),
      )
      .set('X-CSRF-Token', rotatedCookies[AUTH_COOKIES.CSRF_TOKEN]!);
    expect(afterRevokeRes.status).toBe(401);
  });

  it('supports logout, logout-all, session listing, and prevents cross-user session revocation', async () => {
    const app = createApp({ disableRateLimit: true });
    const passwordHash = await hashPassword(validPassword);

    await prisma.user.createMany({
      data: [
        {
          fullName: 'Owner One',
          email: 'one@snapscan.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
        },
        {
          fullName: 'Owner Two',
          email: 'two@snapscan.test',
          passwordHash,
          role: 'BUSINESS_OWNER',
          status: 'ACTIVE',
        },
      ],
    });

    const login1a = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 Chrome/125.0 Linux')
      .send({ email: 'one@snapscan.test', password: validPassword });
    const login1b = await request(app)
      .post('/api/v1/auth/login')
      .set('User-Agent', 'Mozilla/5.0 Safari/17.0 iPhone')
      .send({ email: 'one@snapscan.test', password: validPassword });
    const login2 = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'two@snapscan.test', password: validPassword });

    const cookies1a = parseCookies(login1a.headers['set-cookie']);
    const cookies1b = parseCookies(login1b.headers['set-cookie']);
    const cookies2 = parseCookies(login2.headers['set-cookie']);

    const sessionsRes = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Cookie', cookieHeader(cookies1a, [AUTH_COOKIES.ACCESS_TOKEN]));

    expect(sessionsRes.status).toBe(200);
    expect(sessionsRes.body.data.sessions).toHaveLength(2);
    const currentSession = sessionsRes.body.data.sessions.find(
      (s: { isCurrent: boolean }) => s.isCurrent,
    );
    const otherSession = sessionsRes.body.data.sessions.find(
      (s: { isCurrent: boolean }) => !s.isCurrent,
    );
    expect(currentSession).toBeDefined();
    expect(otherSession).toBeDefined();

    // User 2 cannot revoke User 1's session
    const crossRevoke = await request(app)
      .delete(`/api/v1/auth/sessions/${otherSession.id}`)
      .set('Cookie', cookieHeader(cookies2, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]))
      .set('X-CSRF-Token', cookies2[AUTH_COOKIES.CSRF_TOKEN]!);
    expect(crossRevoke.status).toBe(403);

    // User 1 revokes their own second session
    const selfRevoke = await request(app)
      .delete(`/api/v1/auth/sessions/${otherSession.id}`)
      .set('Cookie', cookieHeader(cookies1a, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]))
      .set('X-CSRF-Token', cookies1a[AUTH_COOKIES.CSRF_TOKEN]!);
    expect(selfRevoke.status).toBe(200);

    // Revoked session 1b can no longer access /me
    const revokedMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader(cookies1b, [AUTH_COOKIES.ACCESS_TOKEN]));
    expect(revokedMe.status).toBe(401);

    // Logout on 1a revokes 1a
    const logoutRes = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieHeader(cookies1a, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]))
      .set('X-CSRF-Token', cookies1a[AUTH_COOKIES.CSRF_TOKEN]!);
    expect(logoutRes.status).toBe(200);

    const afterLogoutMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader(cookies1a, [AUTH_COOKIES.ACCESS_TOKEN]));
    expect(afterLogoutMe.status).toBe(401);

    // Login again with two sessions then logout-all
    const reLoginA = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'one@snapscan.test', password: validPassword });
    const reLoginB = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'one@snapscan.test', password: validPassword });
    const rcA = parseCookies(reLoginA.headers['set-cookie']);
    const rcB = parseCookies(reLoginB.headers['set-cookie']);

    const logoutAllRes = await request(app)
      .post('/api/v1/auth/logout-all')
      .set('Cookie', cookieHeader(rcA, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]))
      .set('X-CSRF-Token', rcA[AUTH_COOKIES.CSRF_TOKEN]!);
    expect(logoutAllRes.status).toBe(200);

    const checkB = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader(rcB, [AUTH_COOKIES.ACCESS_TOKEN]));
    expect(checkB.status).toBe(401);
  });

  it('enforces forced password change (mustChangePassword) and revokes sessions after password update', async () => {
    const app = createApp({ disableRateLimit: true });
    const tempPassword = 'TemporaryPassword#2026';
    const nextPassword = 'UpdatedStrongPassword#2026';
    const passwordHash = await hashPassword(tempPassword);

    await prisma.user.create({
      data: {
        fullName: 'Forced Change Owner',
        email: 'temp@snapscan.test',
        passwordHash,
        role: 'BUSINESS_OWNER',
        status: 'ACTIVE',
        mustChangePassword: true,
      },
    });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'temp@snapscan.test', password: tempPassword });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.mustChangePassword).toBe(true);

    const cookies = parseCookies(loginRes.headers['set-cookie']);

    // Protected route requiring completed password change is blocked
    const blockedSessions = await request(app)
      .get('/api/v1/auth/sessions')
      .set('Cookie', cookieHeader(cookies, [AUTH_COOKIES.ACCESS_TOKEN]));
    expect(blockedSessions.status).toBe(403);
    expect(blockedSessions.body.code).toBe('PASSWORD_CHANGE_REQUIRED');

    // Wrong current password rejected
    const badChange = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', cookieHeader(cookies, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]))
      .set('X-CSRF-Token', cookies[AUTH_COOKIES.CSRF_TOKEN]!)
      .send({ currentPassword: 'WrongCurrentPassword!', newPassword: nextPassword });
    expect(badChange.status).toBe(401);

    // Valid password change succeeds and clears sessions
    const goodChange = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', cookieHeader(cookies, [AUTH_COOKIES.ACCESS_TOKEN, AUTH_COOKIES.CSRF_TOKEN]))
      .set('X-CSRF-Token', cookies[AUTH_COOKIES.CSRF_TOKEN]!)
      .send({ currentPassword: tempPassword, newPassword: nextPassword });
    expect(goodChange.status).toBe(200);

    // Old session revoked
    const oldMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieHeader(cookies, [AUTH_COOKIES.ACCESS_TOKEN]));
    expect(oldMe.status).toBe(401);

    // Old password rejected, new password succeeds with mustChangePassword=false
    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'temp@snapscan.test', password: tempPassword });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'temp@snapscan.test', password: nextPassword });
    expect(newLogin.status).toBe(200);
    expect(newLogin.body.data.user.mustChangePassword).toBe(false);
  });

  it('applies stricter rate limiting to POST /api/v1/auth/login', async () => {
    process.env.LOGIN_RATE_LIMIT_MAX = '2';
    resetEnvCache();

    const app = createApp();

    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'rate@snapscan.test', password: 'WrongPassword1234!' })
      .expect(401);
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'rate@snapscan.test', password: 'WrongPassword1234!' })
      .expect(401);

    const limited = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'rate@snapscan.test', password: 'WrongPassword1234!' });

    expect(limited.status).toBe(429);
    expect(limited.body.code).toBe('RATE_LIMIT_EXCEEDED');

    process.env.LOGIN_RATE_LIMIT_MAX = '10';
    resetEnvCache();
  });
});
