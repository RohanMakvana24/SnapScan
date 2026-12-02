'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuItemEditor } from '@/features/menu-management/components/menu-item-editor';
import { useAdminMenuCategoriesQuery } from '@/features/menu-management/hooks/use-menu-management';

function NewItemContent({ businessId, currency }: { businessId: string; currency: string }) {
  const router = useRouter();
  const categoriesQuery = useAdminMenuCategoriesQuery(businessId, false);

  if (categoriesQuery.isLoading) {
    return <Skeleton className="h-96 w-full rounded-xl" />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Add New Menu Item</h2>
          <p className="text-xs text-muted-foreground">
            Create a dish, beverage, or service with pricing, variants, and product photo.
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
        layout="page"
        onSaved={() => router.push(`/admin/businesses/${businessId}/menu`)}
        onCancel={() => router.push(`/admin/businesses/${businessId}/menu`)}
      />
    </div>
  );
}

export default function AdminBusinessNewMenuItemPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="menu"
      menuSubSection="items"
    >
      {(business) => <NewItemContent businessId={business.id} currency={business.currency} />}
    </BusinessAdminSubpageFrame>
  );
}
