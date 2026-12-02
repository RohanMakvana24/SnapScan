'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuItemEditor } from '@/features/menu-management/components/menu-item-editor';
import {
  useAdminMenuCategoriesQuery,
  useAdminMenuItemQuery,
} from '@/features/menu-management/hooks/use-menu-management';

function EditItemContent({
  businessId,
  itemId,
  currency,
}: {
  businessId: string;
  itemId: string;
  currency: string;
}) {
  const router = useRouter();
  const categoriesQuery = useAdminMenuCategoriesQuery(businessId, false);
  const itemQuery = useAdminMenuItemQuery(businessId, itemId);

  if (categoriesQuery.isLoading || itemQuery.isLoading) {
    return <Skeleton className="h-96 w-full rounded-xl" />;
  }

  if (itemQuery.isError || !itemQuery.data) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 text-center">
        <AlertCircle className="mx-auto mb-2 h-6 w-6 text-destructive" aria-hidden="true" />
        <h2 className="text-base font-semibold">Menu item not found</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {itemQuery.error instanceof Error ? itemQuery.error.message : 'Unable to load item.'}
        </p>
        <Button className="mt-4" variant="outline" size="sm" asChild>
          <Link href={`/admin/businesses/${businessId}/menu`}>Back to Menu Builder</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Edit &ldquo;{itemQuery.data.name}&rdquo;</h2>
          <p className="text-xs text-muted-foreground">
            Update pricing, variants, availability, dietary badge, and product image.
          </p>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/admin/businesses/${businessId}/menu`}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Menu Builder
          </Link>
        </Button>
      </div>

      <MenuItemEditor
        businessId={businessId}
        currency={currency}
        categories={categoriesQuery.data ?? []}
        item={itemQuery.data}
        layout="page"
        onSaved={() => router.push(`/admin/businesses/${businessId}/menu`)}
        onCancel={() => router.push(`/admin/businesses/${businessId}/menu`)}
      />
    </div>
  );
}

export default function AdminBusinessEditMenuItemPage() {
  const params = useParams<{ businessId: string; itemId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="menu"
      menuSubSection="items"
    >
      {(business) => (
        <EditItemContent
          businessId={business.id}
          itemId={params.itemId}
          currency={business.currency}
        />
      )}
    </BusinessAdminSubpageFrame>
  );
}

