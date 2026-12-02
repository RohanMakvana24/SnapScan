'use client';

import { useParams } from 'next/navigation';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuCategoryManager } from '@/features/menu-management/components/menu-category-manager';

export default function AdminBusinessMenuCategoriesPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="menu"
      menuSubSection="categories"
    >
      {(business) => <MenuCategoryManager businessId={business.id} />}
    </BusinessAdminSubpageFrame>
  );
}

