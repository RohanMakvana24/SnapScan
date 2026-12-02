import type { CookieOptions, Response } from 'express';
import { getEnv } from '../../config/env';
import { parseDurationToMs } from './tokens';

export const AUTH_COOKIES = {
  ACCESS_TOKEN: 'snapscan_access_token',
  REFRESH_TOKEN: 'snapscan_refresh_token',
  CSRF_TOKEN: 'snapscan_csrf_token',
  SESSION_PRESENCE: 'snapscan_session',
} as const;

const REFRESH_COOKIE_PATH = '/api/v1/auth';

function buildBaseCookieOptions(): CookieOptions {
  const env = getEnv();
  return {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
  };
}

export function getRefreshTokenTtlMs(): number {
  const env = getEnv();
  return env.REFRESH_TOKEN_EXPIRES_IN_DAYS * 24 * 60 * 60 * 1000;
}

export function setCsrfCookie(res: Response, csrfToken: string): void {
  res.cookie(AUTH_COOKIES.CSRF_TOKEN, csrfToken, {
    ...buildBaseCookieOptions(),
    httpOnly: false,
    path: '/',
    maxAge: getRefreshTokenTtlMs(),
  });
}

export function setAuthCookies(
  res: Response,
  tokens: {
    accessToken: string;
    refreshToken: string;
    csrfToken: string;
  },
): void {
  const env = getEnv();
  const base = buildBaseCookieOptions();
  const accessTtlMs = parseDurationToMs(env.JWT_ACCESS_EXPIRES_IN);
  const refreshTtlMs = getRefreshTokenTtlMs();

  res.cookie(AUTH_COOKIES.ACCESS_TOKEN, tokens.accessToken, {
    ...base,
    httpOnly: true,
    path: '/',
    maxAge: accessTtlMs,
  });

  res.cookie(AUTH_COOKIES.REFRESH_TOKEN, tokens.refreshToken, {
    ...base,
    httpOnly: true,
    path: REFRESH_COOKIE_PATH,
    maxAge: refreshTtlMs,
  });

  res.cookie(AUTH_COOKIES.SESSION_PRESENCE, '1', {
    ...base,
    httpOnly: true,
    path: '/',
    maxAge: refreshTtlMs,
  });

  setCsrfCookie(res, tokens.csrfToken);
}

export function clearAuthCookies(res: Response): void {
  const base = buildBaseCookieOptions();

  res.clearCookie(AUTH_COOKIES.ACCESS_TOKEN, {
    ...base,
    httpOnly: true,
    path: '/',
  });

  res.clearCookie(AUTH_COOKIES.REFRESH_TOKEN, {
    ...base,
    httpOnly: true,
    path: REFRESH_COOKIE_PATH,
  });

  res.clearCookie(AUTH_COOKIES.SESSION_PRESENCE, {
    ...base,
    httpOnly: true,
    path: '/',
  });

  res.clearCookie(AUTH_COOKIES.CSRF_TOKEN, {
    ...base,
    httpOnly: false,
    path: '/',
  });
}
