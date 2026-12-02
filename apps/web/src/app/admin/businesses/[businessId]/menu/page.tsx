'use client';

import { useParams } from 'next/navigation';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuBuilderWorkspace } from '@/features/menu-management/components/menu-builder-workspace';

export default function AdminBusinessMenuPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="menu"
      menuSubSection="builder"
    >
      {(business) => <MenuBuilderWorkspace business={business} />}
    </BusinessAdminSubpageFrame>
  );
}

