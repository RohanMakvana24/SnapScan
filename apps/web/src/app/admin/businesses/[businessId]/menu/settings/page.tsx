'use client';

import { useParams } from 'next/navigation';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { MenuSettingsPanel } from '@/features/menu-management/components/menu-settings-form';

export default function AdminBusinessMenuSettingsPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame
      businessId={params.businessId}
      activeSection="settings"
      menuSubSection="settings"
    >
      {(business) => <MenuSettingsPanel businessId={business.id} />}
    </BusinessAdminSubpageFrame>
  );
}

