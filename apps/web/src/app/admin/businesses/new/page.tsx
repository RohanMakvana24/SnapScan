'use client';

import { AdminShell } from '@/components/layouts/admin-shell';
import { BusinessOnboardingWizard } from '@/features/admin-businesses/components/business-onboarding-wizard';

export default function NewBusinessPage() {
  return (
    <AdminShell activeSection="businesses">
      <BusinessOnboardingWizard />
    </AdminShell>
  );
}
