import type { Express } from 'express';
import sharp from 'sharp';
import request from 'supertest';
import { prisma } from '../../src/core/database/prisma';
import { AUTH_COOKIES } from '../../src/core/security/cookies';
import { hashPassword } from '../../src/core/security/password';

export function extractCookies(
  setCookieHeader: string[] | string | undefined,
): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!setCookieHeader) return cookies;
  const rows = Array.isArray(setCookieHeader) ? setCookieHeader : [setCookieHeader];
  for (const row of rows) {
    const first = row.split(';')[0] ?? '';
    const eqIndex = first.indexOf('=');
    if (eqIndex > 0) {
      const name = first.slice(0, eqIndex).trim();
      const val = first.slice(eqIndex + 1).trim();
      cookies[name] = decodeURIComponent(val);
    }
  }
  return cookies;
}

export function serializeCookieHeader(cookies: Record<string, string>): string {
  return Object.entries(cookies)
    .filter(([, val]) => Boolean(val))
    .map(([name, val]) => `${name}=${encodeURIComponent(val)}`)
    .join('; ');
}

export interface AuthSessionHandle {
  userId: string;
  email: string;
  cookieHeader: string;
  csrfToken: string;
}

export async function createAndLoginSuperAdmin(
  app: Express,
  email = 'superadmin@snapscan.test',
  password = 'AdminPassword#2026',
): Promise<AuthSessionHandle> {
  const passwordHash = await hashPassword(password);
  const admin = await prisma.user.create({
    data: {
      fullName: 'Super Admin Test',
      email,
      passwordHash,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
    select: { id: true, email: true },
  });

  return loginWithCredentials(app, admin.id, admin.email, password);
}

export async function loginWithCredentials(
  app: Express,
  userId: string,
  email: string,
  password: string,
): Promise<AuthSessionHandle> {
  const csrfRes = await request(app).get('/api/v1/auth/csrf');
  const csrfCookies = extractCookies(csrfRes.headers['set-cookie']);
  const csrfToken = csrfRes.body.data.csrfToken as string;

  const loginRes = await request(app)
    .post('/api/v1/auth/login')
    .set('Cookie', serializeCookieHeader(csrfCookies))
    .set('X-CSRF-Token', csrfToken)
    .send({ email, password });

  if (loginRes.status !== 200) {
    throw new Error(
      `Login failed in test helper (${loginRes.status}): ${JSON.stringify(loginRes.body)}`,
    );
  }

  const loginCookies = extractCookies(loginRes.headers['set-cookie']);
  const merged = {
    ...csrfCookies,
    ...loginCookies,
  };

  return {
    userId,
    email,
    cookieHeader: serializeCookieHeader(merged),
    csrfToken: merged[AUTH_COOKIES.CSRF_TOKEN] ?? csrfToken,
  };
}

export async function createTestPngBuffer(
  options: {
    width?: number;
    height?: number;
    transparent?: boolean;
  } = {},
): Promise<Buffer> {
  return sharp({
    create: {
      width: options.width ?? 120,
      height: options.height ?? 120,
      channels: 4,
      background: options.transparent
        ? { r: 15, g: 118, b: 110, alpha: 0.4 }
        : { r: 15, g: 118, b: 110, alpha: 1 },
    },
  })
    .withMetadata({ exif: { IFD0: { ImageDescription: 'Sensitive GPS EXIF Should Strip' } } })
    .png()
    .toBuffer();
}

export async function createTestJpegBuffer(width = 320, height = 180): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 217, g: 119, b: 6 },
    },
  })
    .withMetadata({ exif: { IFD0: { Artist: 'Should Be Stripped' } } })
    .jpeg()
    .toBuffer();
}

export async function createTestWebpBuffer(width = 160, height = 160): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 4,
      background: { r: 20, g: 20, b: 19, alpha: 0.8 },
    },
  })
    .webp()
    .toBuffer();
}

export function buildStandardWeekHours() {
  return [
    {
      dayOfWeek: 'MONDAY' as const,
      openingTime: '09:00',
      closingTime: '22:00',
      closesNextDay: false,
      isClosed: false,
    },
    {
      dayOfWeek: 'TUESDAY' as const,
      openingTime: '09:00',
      closingTime: '22:00',
      closesNextDay: false,
      isClosed: false,
    },
    {
      dayOfWeek: 'WEDNESDAY' as const,
      openingTime: '09:00',
      closingTime: '22:00',
      closesNextDay: false,
      isClosed: false,
    },
    {
      dayOfWeek: 'THURSDAY' as const,
      openingTime: '09:00',
      closingTime: '22:00',
      closesNextDay: false,
      isClosed: false,
    },
    {
      dayOfWeek: 'FRIDAY' as const,
      openingTime: '09:00',
      closingTime: '14:00',
      closesNextDay: false,
      isClosed: false,
    },
    {
      dayOfWeek: 'FRIDAY' as const,
      openingTime: '17:00',
      closingTime: '23:30',
      closesNextDay: false,
      isClosed: false,
    },
    {
      dayOfWeek: 'SATURDAY' as const,
      openingTime: '21:00',
      closingTime: '02:00',
      closesNextDay: true,
      isClosed: false,
    },
    {
      dayOfWeek: 'SUNDAY' as const,
      openingTime: null,
      closingTime: null,
      closesNextDay: false,
      isClosed: true,
    },
  ];
}
