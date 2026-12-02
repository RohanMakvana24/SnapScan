'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { registerAuthFailureHandler } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';

const PROTECTED_PREFIXES = ['/admin', '/dashboard', '/change-password'];

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    registerAuthFailureHandler(() => {
      queryClient.removeQueries({ queryKey: queryKeys.auth.all });
      const isProtected = PROTECTED_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      );
      if (isProtected) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      }
    });

    return () => {
      registerAuthFailureHandler(null);
    };
  }, [pathname, queryClient, router]);

  return <>{children}</>;
}
