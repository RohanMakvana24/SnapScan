'use client';

import { useParams } from 'next/navigation';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuPreviewWorkspace } from '@/features/menu-management/components/menu-preview-workspace';

export default function AdminBusinessMenuPreviewPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="menu"
      menuSubSection="preview"
    >
      {(business) => <MenuPreviewWorkspace business={business} />}
    </BusinessAdminSubpageFrame>
  );
}

