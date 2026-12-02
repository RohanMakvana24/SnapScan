import { NextResponse, type NextRequest } from 'next/server';
import type { AuthUser } from '@snapscan/shared';
import { publicEnv } from '@/config/env';
import {
  getDefaultRouteForUser,
  resolvePostLoginDestination,
} from '@/features/auth/utils/redirect';

const PROTECTED_PATHS = ['/admin', '/dashboard', '/change-password'] as const;

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

async function fetchAuthenticatedUser(request: NextRequest): Promise<AuthUser | null> {
  const accessToken = request.cookies.get('snapscan_access_token')?.value;
  if (!accessToken) {
    return null;
  }

  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3000);

  try {
    const response = await fetch(`${publicEnv.NEXT_PUBLIC_API_URL}/auth/me`, {
      method: 'GET',
      headers: {
        Cookie: cookieHeader,
        Accept: 'application/json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      success?: boolean;
      data?: { user?: AuthUser };
    };
    return payload.data?.user ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const hasAccessCookie = Boolean(request.cookies.get('snapscan_access_token')?.value);
  const hasSessionCookie = Boolean(request.cookies.get('snapscan_session')?.value);

  if (pathname === '/login') {
    if (!hasAccessCookie) {
      return NextResponse.next();
    }

    const user = await fetchAuthenticatedUser(request);
    if (user) {
      const destination = resolvePostLoginDestination(user, searchParams.get('next'));
      return NextResponse.redirect(new URL(destination, request.url));
    }

    return NextResponse.next();
  }

  if (isProtectedPath(pathname)) {
    // No access cookie and no 7-day session indicator -> immediate server-side redirect to /login.
    if (!hasAccessCookie && !hasSessionCookie) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (hasAccessCookie) {
      const user = await fetchAuthenticatedUser(request);

      if (user) {
        if (user.mustChangePassword && pathname !== '/change-password') {
          return NextResponse.redirect(new URL('/change-password', request.url));
        }

        if (pathname.startsWith('/admin') && user.role !== 'SUPER_ADMIN') {
          return NextResponse.redirect(new URL(getDefaultRouteForUser(user), request.url));
        }

        return NextResponse.next();
      }

      // Access cookie invalid/expired without a refresh session indicator -> redirect to /login.
      if (!hasSessionCookie) {
        const loginUrl = new URL('/login', request.url);
        loginUrl.searchParams.set('next', pathname);
        return NextResponse.redirect(loginUrl);
      }
    }

    // If only snapscan_session exists (e.g., 15m access token expired), allow the minimal
    // ProtectedRouteGuard loading shell to run single-flight /auth/refresh seamlessly.
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/login', '/admin/:path*', '/dashboard/:path*', '/change-password/:path*'],
};
