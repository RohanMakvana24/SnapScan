import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ProtectedRouteGuard } from '@/features/auth/components/protected-route-guard';

export const metadata: Metadata = {
  title: 'Super Admin',
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <ProtectedRouteGuard allowedRoles={['SUPER_ADMIN']}>{children}</ProtectedRouteGuard>;
}
