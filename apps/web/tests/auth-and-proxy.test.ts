import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

process.env.NEXT_PUBLIC_APP_NAME = 'SnapScan';
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000/api/v1';

describe('Frontend auth schemas, redirect safety, and Next.js proxy guards', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('validates login and change-password schemas', async () => {
    const { loginFormSchema, changePasswordFormSchema } =
      await import('../src/features/auth/schemas/auth.schemas');

    expect(
      loginFormSchema.safeParse({ email: 'owner@cafe.com', password: 'any-password' }).success,
    ).toBe(true);
    expect(loginFormSchema.safeParse({ email: 'invalid-email', password: 'abc' }).success).toBe(
      false,
    );

    expect(
      changePasswordFormSchema.safeParse({
        currentPassword: 'CurrentPassword123!',
        newPassword: 'short',
        confirmNewPassword: 'short',
      }).success,
    ).toBe(false);

    expect(
      changePasswordFormSchema.safeParse({
        currentPassword: 'CurrentPassword123!',
        newPassword: 'NewStrongPassword123!',
        confirmNewPassword: 'MismatchPassword123!',
      }).success,
    ).toBe(false);

    expect(
      changePasswordFormSchema.safeParse({
        currentPassword: 'CurrentPassword123!',
        newPassword: 'NewStrongPassword123!',
        confirmNewPassword: 'NewStrongPassword123!',
      }).success,
    ).toBe(true);
  });

  it('enforces role-based redirects and rejects open redirects', async () => {
    const { getDefaultRouteForUser, resolvePostLoginDestination, sanitizeRedirectPath } =
      await import('../src/features/auth/utils/redirect');

    expect(sanitizeRedirectPath('https://evil.com')).toBeNull();
    expect(sanitizeRedirectPath('//evil.com/admin')).toBeNull();
    expect(sanitizeRedirectPath('/\\evil.com')).toBeNull();
    expect(sanitizeRedirectPath('/login')).toBeNull();
    expect(sanitizeRedirectPath('/dashboard')).toBe('/dashboard');

    expect(getDefaultRouteForUser({ role: 'SUPER_ADMIN', mustChangePassword: false })).toBe(
      '/admin',
    );
    expect(getDefaultRouteForUser({ role: 'BUSINESS_OWNER', mustChangePassword: false })).toBe(
      '/dashboard',
    );
    expect(getDefaultRouteForUser({ role: 'SUPER_ADMIN', mustChangePassword: true })).toBe(
      '/change-password',
    );

    // Owner cannot be redirected to /admin via ?next=/admin
    expect(
      resolvePostLoginDestination({ role: 'BUSINESS_OWNER', mustChangePassword: false }, '/admin'),
    ).toBe('/dashboard');

    // Forced password change overrides any requested ?next destination
    expect(
      resolvePostLoginDestination({ role: 'SUPER_ADMIN', mustChangePassword: true }, '/admin'),
    ).toBe('/change-password');
  });

  it('redirects unauthenticated visitors from /admin and /dashboard to /login', async () => {
    const { proxy } = await import('../src/proxy');

    const adminRes = await proxy(new NextRequest('http://localhost:3000/admin'));
    expect(adminRes.status).toBe(307);
    expect(adminRes.headers.get('location')).toBe('http://localhost:3000/login?next=%2Fadmin');

    const dashRes = await proxy(new NextRequest('http://localhost:3000/dashboard'));
    expect(dashRes.status).toBe(307);
    expect(dashRes.headers.get('location')).toBe('http://localhost:3000/login?next=%2Fdashboard');
  });

  it('enforces role redirects and mustChangePassword in Next.js proxy when authenticated', async () => {
    const { proxy } = await import('../src/proxy');

    // BUSINESS_OWNER visiting /admin -> redirected to /dashboard
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'u1',
              role: 'BUSINESS_OWNER',
              status: 'ACTIVE',
              mustChangePassword: false,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as unknown as typeof fetch;

    const ownerAdminReq = new NextRequest('http://localhost:3000/admin', {
      headers: { cookie: 'snapscan_access_token=fake-jwt' },
    });
    const ownerAdminRes = await proxy(ownerAdminReq);
    expect(ownerAdminRes.status).toBe(307);
    expect(ownerAdminRes.headers.get('location')).toBe('http://localhost:3000/dashboard');

    // Authenticated SUPER_ADMIN visiting /login -> redirected to /admin
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'a1',
              role: 'SUPER_ADMIN',
              status: 'ACTIVE',
              mustChangePassword: false,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as unknown as typeof fetch;

    const adminLoginReq = new NextRequest('http://localhost:3000/login', {
      headers: { cookie: 'snapscan_access_token=fake-jwt' },
    });
    const adminLoginRes = await proxy(adminLoginReq);
    expect(adminLoginRes.status).toBe(307);
    expect(adminLoginRes.headers.get('location')).toBe('http://localhost:3000/admin');

    // User with mustChangePassword=true visiting /dashboard -> redirected to /change-password
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            user: {
              id: 'u2',
              role: 'BUSINESS_OWNER',
              status: 'ACTIVE',
              mustChangePassword: true,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ) as unknown as typeof fetch;

    const forcedReq = new NextRequest('http://localhost:3000/dashboard', {
      headers: { cookie: 'snapscan_access_token=fake-jwt' },
    });
    const forcedRes = await proxy(forcedReq);
    expect(forcedRes.status).toBe(307);
    expect(forcedRes.headers.get('location')).toBe('http://localhost:3000/change-password');
  });
});
