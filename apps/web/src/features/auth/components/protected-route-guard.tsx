'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { LoadingState } from '@/components/shared/loading-state';
import { useCurrentUser } from '../hooks/use-auth';
import type { UserRole } from '../types/auth.types';
import { getDefaultRouteForUser } from '../utils/redirect';

interface ProtectedRouteGuardProps {
  children: ReactNode;
  allowedRoles?: UserRole[];
  allowWhenPasswordChangeRequired?: boolean;
}

export function ProtectedRouteGuard({
  children,
  allowedRoles,
  allowWhenPasswordChangeRequired = false,
}: ProtectedRouteGuardProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: user, isPending, isError } = useCurrentUser();

  useEffect(() => {
    if (isPending) {
      return;
    }

    if (isError || !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }

    if (user.mustChangePassword && !allowWhenPasswordChangeRequired) {
      router.replace('/change-password');
      return;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
      router.replace(getDefaultRouteForUser(user));
    }
  }, [allowWhenPasswordChangeRequired, allowedRoles, isError, isPending, pathname, router, user]);

  if (isPending || !user) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center px-4">
        <LoadingState label="Verifying your SnapScan session…" />
      </div>
    );
  }

  if (user.mustChangePassword && !allowWhenPasswordChangeRequired) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center px-4">
        <LoadingState label="Redirecting to required password update…" />
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto flex min-h-[60dvh] max-w-md items-center justify-center px-4">
        <LoadingState label="Redirecting to your workspace…" />
      </div>
    );
  }

  return <>{children}</>;
}
