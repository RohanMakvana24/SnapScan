import type { AuthUser } from '../types/auth.types';

const ALLOWED_REDIRECT_PREFIXES = ['/admin', '/dashboard', '/change-password'] as const;

export function getDefaultRouteForUser(
  user: Pick<AuthUser, 'role' | 'mustChangePassword'>,
): string {
  if (user.mustChangePassword) {
    return '/change-password';
  }
  return user.role === 'SUPER_ADMIN' ? '/admin' : '/dashboard';
}

/**
 * Prevents open redirects and redirect loops by allowing only known internal relative paths.
 */
export function sanitizeRedirectPath(rawPath: string | null | undefined): string | null {
  if (!rawPath) {
    return null;
  }

  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
    return null;
  }

  // Reject scheme injections or backslash obfuscation.
  if (trimmed.includes(':') || trimmed.includes('\\')) {
    return null;
  }

  if (trimmed === '/login' || trimmed.startsWith('/login?')) {
    return null;
  }

  const pathname = trimmed.split('?')[0] ?? '/';
  if (pathname === '/') {
    return trimmed;
  }

  const matchesAllowed = ALLOWED_REDIRECT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  return matchesAllowed ? trimmed : null;
}

export function resolvePostLoginDestination(
  user: Pick<AuthUser, 'role' | 'mustChangePassword'>,
  requestedNext: string | null | undefined,
): string {
  if (user.mustChangePassword) {
    return '/change-password';
  }

  const safeNext = sanitizeRedirectPath(requestedNext);
  if (!safeNext) {
    return getDefaultRouteForUser(user);
  }

  // Prevent BUSINESS_OWNER from being redirected into /admin.
  if (safeNext.startsWith('/admin') && user.role !== 'SUPER_ADMIN') {
    return '/dashboard';
  }

  return safeNext;
}
