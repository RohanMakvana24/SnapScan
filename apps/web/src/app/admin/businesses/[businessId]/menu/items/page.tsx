'use client';

import { useParams } from 'next/navigation';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuItemsDirectory } from '@/features/menu-management/components/menu-items-directory';

export default function AdminBusinessMenuItemsPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="menu"
      menuSubSection="items"
    >
      {(business) => <MenuItemsDirectory business={business} />}
    </BusinessAdminSubpageFrame>
  );
}

