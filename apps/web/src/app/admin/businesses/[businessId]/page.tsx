'use client';

import Link from 'next/link';
import { Suspense } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle } from 'lucide-react';
import { AdminShell } from '@/components/layouts/admin-shell';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  BusinessDetailView,
  type DetailTab,
} from '@/features/admin-businesses/components/business-detail-view';
import { useAdminBusinessDetailQuery } from '@/features/admin-businesses/hooks/use-admin-businesses';

const VALID_DETAIL_TABS = new Set<DetailTab>([
  'overview',
  'branding',
  'hours',
  'owners',
  'activity',
  'preview',
]);

function AdminBusinessDetailContent() {
  const params = useParams<{ businessId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const businessId = params.businessId;
  const query = useAdminBusinessDetailQuery(businessId);

  const requestedTab = searchParams.get('tab') as DetailTab | null;
  const activeTab: DetailTab =
    requestedTab && VALID_DETAIL_TABS.has(requestedTab) ? requestedTab : 'overview';

  const handleTabChange = (nextTab: DetailTab) => {
    const nextUrl =
      nextTab === 'overview'
        ? `/admin/businesses/${businessId}`
        : `/admin/businesses/${businessId}?tab=${nextTab}`;
    router.replace(nextUrl, { scroll: false });
  };

  if (query.isLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-7 w-7 text-destructive" aria-hidden="true" />
        <h1 className="text-lg font-semibold">Unable to Load Business</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {query.error instanceof Error ? query.error.message : 'Business was not found.'}
        </p>
        <Button className="mt-4" variant="outline" asChild>
          <Link href="/admin/businesses">Return to Businesses</Link>
        </Button>
      </div>
    );
  }

  return (
    <BusinessDetailView
      key={`${query.data.id}-${query.data.updatedAt}`}
      business={query.data}
      activeTab={activeTab}
      onTabChange={handleTabChange}
    />
  );
}

export default function AdminBusinessDetailPage() {
  return (
    <AdminShell activeSection="businesses">
      <Suspense
        fallback={
          <div className="mx-auto max-w-6xl space-y-4">
            <Skeleton className="h-10 w-64" />
            <Skeleton className="h-64 w-full" />
          </div>
        }
      >
        <AdminBusinessDetailContent />
      </Suspense>
    </AdminShell>
  );
}
