import type { ReactNode } from 'react';
import { SiteFooter } from '@/components/layouts/site-footer';
import { SiteHeader } from '@/components/layouts/site-header';
import { publicEnv } from '@/config/env';

export default function PublicBusinessLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader appName={publicEnv.NEXT_PUBLIC_APP_NAME} />
      <main className="flex-1">{children}</main>
      <SiteFooter appName={publicEnv.NEXT_PUBLIC_APP_NAME} />
    </div>
  );
}
