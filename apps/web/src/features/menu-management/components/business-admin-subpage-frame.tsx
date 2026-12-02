'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { AlertCircle } from 'lucide-react';
import type { AdminBusinessDetailDto } from '@snapscan/shared';
import { AdminShell } from '@/components/layouts/admin-shell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BusinessWorkspaceHeader,
  type BusinessWorkspaceSection,
  type MenuSubSection,
} from '@/features/admin-businesses/components/business-workspace-header';
import { useAdminBusinessDetailQuery } from '@/features/admin-businesses/hooks/use-admin-businesses';

export function BusinessAdminSubpageFrame({
  businessId,
  activeSection,
  menuSubSection,
  headerActions,
  children,
}: {
  businessId: string;
  activeSection: BusinessWorkspaceSection;
  menuSubSection?: MenuSubSection;
  headerActions?: ReactNode;
  children: (business: AdminBusinessDetailDto) => ReactNode;
}) {
  const businessQuery = useAdminBusinessDetailQuery(businessId);

  return (
    <AdminShell activeSection="businesses">
      {businessQuery.isLoading ? (
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-10 w-72" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      ) : businessQuery.isError || !businessQuery.data ? (
        <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-8 text-center">
          <AlertCircle className="mx-auto mb-3 h-7 w-7 text-destructive" aria-hidden="true" />
          <h1 className="text-lg font-semibold">Unable to Load Business</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {businessQuery.error instanceof Error
              ? businessQuery.error.message
              : 'Business could not be found.'}
          </p>
          <Button className="mt-4" variant="outline" asChild>
            <Link href="/admin/businesses">Return to Businesses</Link>
          </Button>
        </div>
      ) : (
        <div className="mx-auto max-w-6xl space-y-6">
          <BusinessWorkspaceHeader
            business={businessQuery.data}
            activeSection={activeSection}
            menuSubSection={menuSubSection}
            actions={headerActions}
          />
          {children(businessQuery.data)}
        </div>
      )}
    </AdminShell>
  );
}
