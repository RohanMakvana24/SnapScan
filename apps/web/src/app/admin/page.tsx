'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { ArrowRight, Building2, Clock, Plus, ShieldCheck, Users } from 'lucide-react';
import { AdminShell, type AdminNavSection } from '@/components/layouts/admin-shell';
import { EmptyState } from '@/components/shared/empty-state';
import { BusinessStatusBadge, PublicationStatusBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAdminBusinessesQuery } from '@/features/admin-businesses/hooks/use-admin-businesses';
import { useAdminOwnersQuery } from '@/features/admin-owners/hooks/use-admin-owners';
import { ChangePasswordForm } from '@/features/auth/components/change-password-form';
import { SessionManager } from '@/features/auth/components/session-manager';
import { useAuth } from '@/features/auth/hooks/use-auth';

const PLANNED_MODULE_COPY: Record<
  'subscriptions' | 'qr-codes' | 'analytics',
  { title: string; phase: string; description: string }
> = {
  subscriptions: {
    title: 'Subscriptions & Billing',
    phase: 'Planned for Phase 04',
    description:
      'Razorpay subscription management, plan entitlements, and billing status controls will be implemented in a dedicated billing phase.',
  },
  'qr-codes': {
    title: 'QR Code Management',
    phase: 'Upcoming Phase',
    description:
      'Dynamic QR code asset generation and printable table tents for published business URLs are scheduled next.',
  },
  analytics: {
    title: 'Platform Analytics',
    phase: 'Planned for Future Phase',
    description: 'Platform-wide scan and engagement reporting is reserved for a later phase.',
  },
};

function AdminDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const paramSection = searchParams.get('section');
  const section: AdminNavSection =
    paramSection === 'settings' ||
    paramSection === 'subscriptions' ||
    paramSection === 'qr-codes' ||
    paramSection === 'analytics'
      ? paramSection
      : 'overview';

  const handleSelectSection = (next: AdminNavSection) => {
    if (next === 'businesses') {
      router.push('/admin/businesses');
      return;
    }
    if (next === 'owners') {
      router.push('/admin/owners');
      return;
    }
    router.push(next === 'overview' ? '/admin' : `/admin?section=${next}`);
  };

  const businessesQuery = useAdminBusinessesQuery({ page: 1, limit: 5 });
  const ownersQuery = useAdminOwnersQuery({ page: 1, limit: 5 });
  const summary = businessesQuery.data?.summary;

  return (
    <AdminShell activeSection={section} onSelectSection={handleSelectSection}>
      {section === 'overview' ? (
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Platform Overview</h1>
              <p className="text-sm text-muted-foreground">
                Authenticated as{' '}
                <span className="font-medium text-foreground">{user?.fullName}</span>. Manage tenant
                workspaces, onboarding, owner credentials, and publication states.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" asChild>
                <Link href="/admin/owners">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Business Owners
                </Link>
              </Button>
              <Button asChild>
                <Link href="/admin/businesses/new">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Onboard Business
                </Link>
              </Button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Businesses</CardDescription>
                <CardTitle className="text-3xl tabular-nums">{summary?.total ?? '—'}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Non-archived tenant workspaces
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Active Workspaces</CardDescription>
                <CardTitle className="text-3xl tabular-nums text-[var(--status-success)]">
                  {summary?.active ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {summary?.suspended ?? 0} suspended · {summary?.inactive ?? 0} inactive
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Published Storefronts</CardDescription>
                <CardTitle className="text-3xl tabular-nums text-primary">
                  {summary?.published ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {summary?.draft ?? 0} saved as draft
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Business Owners</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {ownersQuery.data?.pagination.total ?? '—'}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Provisioned owner accounts
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Recent Businesses</CardTitle>
                  <CardDescription>Latest onboarded tenant workspaces</CardDescription>
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/admin/businesses">
                    View all
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {businessesQuery.data?.items && businessesQuery.data.items.length > 0 ? (
                  <div className="divide-y divide-border">
                    {businessesQuery.data.items.map((biz) => (
                      <Link
                        key={biz.id}
                        href={`/admin/businesses/${biz.id}`}
                        className="flex items-center justify-between gap-3 py-3 text-sm transition-colors hover:text-primary"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{biz.name}</p>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            /b/{biz.slug} · {biz.category?.name ?? 'Uncategorized'}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <BusinessStatusBadge status={biz.status} archivedAt={biz.archivedAt} />
                          <PublicationStatusBadge status={biz.publicationStatus} />
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    No businesses onboarded yet. Start with the 6-step onboarding wizard.
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">Administrator Session</CardTitle>
                  <Badge variant="success">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    Active
                  </Badge>
                </div>
                <CardDescription>Verified identity from `/api/v1/auth/me`</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Name</span>
                  <span className="font-medium">{user?.fullName}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-mono text-xs">{user?.email}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Role</span>
                  <Badge>{user?.role}</Badge>
                </div>
                <div className="pt-2">
                  <Button variant="outline" size="sm" className="w-full" asChild>
                    <Link href="/admin/businesses">
                      <Building2 className="h-4 w-4" aria-hidden="true" />
                      Open Business Directory
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : section === 'settings' ? (
        <div className="mx-auto max-w-4xl space-y-6">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Account & Security Settings</h1>
            <p className="text-sm text-muted-foreground">
              Update your password and manage active Super Admin sessions.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Change Password</CardTitle>
                <CardDescription>
                  Updating your password revokes all existing sessions across devices.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChangePasswordForm />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Device Sessions</CardTitle>
                <CardDescription>
                  Inspect or revoke your current and other active sessions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SessionManager />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl py-8">
          <EmptyState
            icon={<Clock className="h-5 w-5" aria-hidden="true" />}
            title={`${PLANNED_MODULE_COPY[section as 'subscriptions' | 'qr-codes' | 'analytics']?.title ?? 'Module'} — ${PLANNED_MODULE_COPY[section as 'subscriptions' | 'qr-codes' | 'analytics']?.phase ?? 'Upcoming'}`}
            description={
              PLANNED_MODULE_COPY[section as 'subscriptions' | 'qr-codes' | 'analytics']
                ?.description ?? 'Reserved for an upcoming phase.'
            }
          />
        </div>
      )}
    </AdminShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <AdminDashboardContent />
    </Suspense>
  );
}
