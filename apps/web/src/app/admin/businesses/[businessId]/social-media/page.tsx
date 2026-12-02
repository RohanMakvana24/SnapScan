'use client';

import { useParams } from 'next/navigation';
import { BusinessAdminSubpageFrame } from '@/features/menu-management/components/business-admin-subpage-frame';
import { SocialLinksManager } from '@/features/menu-management/components/social-links-manager';

export default function AdminBusinessSocialMediaPage() {
  const params = useParams<{ businessId: string }>();
  return (
    <BusinessAdminSubpageFrame businessId={params.businessId} activeSection="social-media">
      {(business) => <SocialLinksManager business={business} />}
    </BusinessAdminSubpageFrame>
  );
}

