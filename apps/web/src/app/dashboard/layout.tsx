import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { ProtectedRouteGuard } from '@/features/auth/components/protected-route-guard';

export const metadata: Metadata = {
  title: 'Owner Studio',
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <ProtectedRouteGuard allowedRoles={['BUSINESS_OWNER']}>{children}</ProtectedRouteGuard>;
}
