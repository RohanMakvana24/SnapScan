'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  Clock,
  Copy,
  ExternalLink,
  LogOut,
  MapPin,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { OwnerShell, type OwnerNavSection } from '@/components/layouts/owner-shell';
import { BusinessPreviewCard } from '@/components/shared/business-preview-card';
import { EmptyState } from '@/components/shared/empty-state';
import { BusinessStatusBadge, PublicationStatusBadge } from '@/components/shared/status-badges';
import { WeeklyHoursDisplay } from '@/components/shared/weekly-hours-display';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ChangePasswordForm } from '@/features/auth/components/change-password-form';
import { SessionManager } from '@/features/auth/components/session-manager';
import { useAuth, useLogoutMutation } from '@/features/auth/hooks/use-auth';
import {
  useOwnerBusinessDetailQuery,
  useOwnerBusinessesQuery,
} from '@/features/owner-businesses/hooks/use-owner-businesses';
import { useOwnerWorkspaceStore } from '@/features/owner-businesses/stores/owner-workspace.store';
import { buildPublicBusinessUrl } from '@/lib/media-url';

const PLANNED_OWNER_SECTIONS: Record<
  Exclude<OwnerNavSection, 'account-settings' | 'business-settings'>,
  { title: string; phase: string; description: string }
> = {
  'new-chat': {
    title: 'AI Menu & Social Assistant',
    phase: 'Planned for Phase 04',
    description:
      'Conversational menu updates and social link management powered by Gemini AI function calling and SSE streaming will arrive in a later phase.',
  },
  'chat-history': {
    title: 'Conversation History',
    phase: 'Planned for Phase 04',
    description:
      'Tenant-scoped chat threads and applied change logs will become available once the AI studio launches.',
  },
  menu: {
    title: 'My Menu',
    phase: 'Upcoming Module',
    description:
      'Menu categories, items, pricing, dietary tags, and product photography will be unlocked in the menu management phase.',
  },
  social: {
    title: 'Social Media Links',
    phase: 'Upcoming Module',
    description: 'Social media profile link management for your public QR page is coming soon.',
  },
  qr: {
    title: 'My QR Code',
    phase: 'Upcoming Module',
    description: 'Dynamic QR code previews and print-ready downloads are coming soon.',
  },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();
  const businessesQuery = useOwnerBusinessesQuery();

  const businesses = useMemo(() => businessesQuery.data ?? [], [businessesQuery.data]);
  const selectedBusinessId = useOwnerWorkspaceStore((s) => s.selectedBusinessId);
  const setSelectedBusinessId = useOwnerWorkspaceStore((s) => s.setSelectedBusinessId);
  const [section, setSection] = useState<OwnerNavSection>('business-settings');
  const [copiedUrl, setCopiedUrl] = useState(false);

  const selectedSummary = useMemo(() => {
    if (selectedBusinessId) {
      const explicit = businesses.find((b) => b.id === selectedBusinessId);
      if (explicit) return explicit;
    }
    return businesses.find((b) => b.status === 'ACTIVE') ?? businesses[0] ?? null;
  }, [businesses, selectedBusinessId]);

  const activeSelectedId =
    selectedSummary && selectedSummary.status === 'ACTIVE' ? selectedSummary.id : null;

  const detailQuery = useOwnerBusinessDetailQuery(activeSelectedId);
  const detail = detailQuery.data;

  const copyPublicUrl = async (slug: string) => {
    try {
      await navigator.clipboard.writeText(buildPublicBusinessUrl(slug));
      setCopiedUrl(true);
      toast.success('Public URL copied');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.error('Unable to copy URL');
    }
  };

  return (
    <OwnerShell
      activeSection={section}
      onSelectSection={setSection}
      businesses={businesses}
      selectedBusinessId={selectedSummary?.id ?? null}
      onSelectBusiness={(id) => {
        setSelectedBusinessId(id);
        setSection('business-settings');
      }}
    >
      {section === 'business-settings' ? (
        <div className="mx-auto max-w-6xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Business Workspace</h1>
              <p className="text-sm text-muted-foreground">
                Configured by your SnapScan administrator. Review branding, hours, location, and
                public storefront availability.
              </p>
            </div>
            {detail ? (
              <div className="flex flex-wrap items-center gap-2">
                <BusinessStatusBadge status={detail.status} />
                <PublicationStatusBadge status={detail.publicationStatus} />
              </div>
            ) : null}
          </div>

          {businessesQuery.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : businesses.length === 0 ? (
            <EmptyState
              icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
              title="No businesses assigned yet"
              description="Your Super Admin will onboard and assign a business workspace to this owner account."
            />
          ) : selectedSummary && selectedSummary.status !== 'ACTIVE' ? (
            <Card className="border-[var(--status-warning)]/40 bg-[var(--status-warning-bg)]">
              <CardContent className="flex items-start gap-3 p-6 text-sm text-[var(--status-warning)]">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-foreground">
                    {selectedSummary.name} is currently {selectedSummary.status}
                  </p>
                  <p className="mt-1">
                    Access to operational settings and storefront management for this business is
                    paused. Contact your SnapScan administrator if you need assistance.
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : detailQuery.isLoading || !detail ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">{detail.name}</CardTitle>
                    <CardDescription>
                      {detail.category?.name ?? 'Business'} · {detail.currency} · {detail.timezone}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3.5">
                      <div className="min-w-0">
                        <p className="text-xs text-muted-foreground">Public Storefront Link</p>
                        <p className="truncate font-mono text-xs font-medium text-foreground">
                          {buildPublicBusinessUrl(detail.slug)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void copyPublicUrl(detail.slug)}
                        >
                          {copiedUrl ? (
                            <Check className="h-3.5 w-3.5 text-[var(--status-success)]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          Copy
                        </Button>
                        {detail.publicationStatus === 'PUBLISHED' ? (
                          <Button size="sm" asChild>
                            <Link href={`/b/${detail.slug}`} target="_blank" rel="noreferrer">
                              <ExternalLink className="h-3.5 w-3.5" />
                              View Live
                            </Link>
                          </Button>
                        ) : null}
                      </div>
                    </div>

                    {detail.description ? (
                      <p className="leading-relaxed text-foreground">{detail.description}</p>
                    ) : null}

                    <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                      <div>
                        <dt className="text-xs text-muted-foreground">Email</dt>
                        <dd className="font-medium">{detail.email ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Phone</dt>
                        <dd className="font-medium">{detail.phone ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">WhatsApp</dt>
                        <dd className="font-medium">{detail.whatsappNumber ?? '—'}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Website</dt>
                        <dd className="truncate font-medium">{detail.websiteUrl ?? '—'}</dd>
                      </div>
                    </dl>
                  </CardContent>
                </Card>

                <div className="grid gap-6 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base">Address</CardTitle>
                        <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-1.5 text-sm">
                      {detail.address ? (
                        <>
                          <p className="font-medium">{detail.address.addressLine1}</p>
                          {detail.address.addressLine2 ? (
                            <p className="text-muted-foreground">{detail.address.addressLine2}</p>
                          ) : null}
                          <p className="text-muted-foreground">
                            {detail.address.city}, {detail.address.state}{' '}
                            {detail.address.postalCode}
                          </p>
                          <p className="text-muted-foreground">{detail.address.country}</p>
                        </>
                      ) : (
                        <p className="text-muted-foreground">No address saved.</p>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Opening Hours</CardTitle>
                      <CardDescription>{detail.timezone}</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <WeeklyHoursDisplay hours={detail.hours} compact />
                    </CardContent>
                  </Card>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Customer Profile Preview
                </p>
                <BusinessPreviewCard
                  data={{
                    name: detail.name,
                    slug: detail.slug,
                    categoryName: detail.category?.name,
                    tagline: detail.tagline,
                    description: detail.description,
                    currency: detail.currency,
                    timezone: detail.timezone,
                    primaryColor: detail.branding?.primaryColor,
                    secondaryColor: detail.branding?.secondaryColor,
                    accentColor: detail.branding?.accentColor,
                    appearanceMode: detail.branding?.appearanceMode,
                    logoUrl: detail.branding?.logoUrl,
                    coverUrl: detail.branding?.coverUrl,
                    contact: {
                      email: detail.email,
                      phone: detail.phone,
                      whatsappNumber: detail.whatsappNumber,
                      websiteUrl: detail.websiteUrl,
                    },
                    address: detail.address,
                    hours: detail.hours,
                  }}
                />
              </div>
            </div>
          )}
        </div>
      ) : section === 'account-settings' ? (
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Account Settings</h1>
              <p className="text-sm text-muted-foreground">
                Authenticated profile, authorized businesses, password updates, and active sessions.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </Button>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Authenticated User Information</CardTitle>
                <CardDescription>Verified profile returned by `/api/v1/auth/me`</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Full name</span>
                  <span className="font-medium">{user?.fullName}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="font-mono text-xs">{user?.email}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Phone</span>
                  <span className="font-mono text-xs">{user?.phone ?? 'Not provided'}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-border pb-2">
                  <span className="text-muted-foreground">Role</span>
                  <Badge>{user?.role}</Badge>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">Status</span>
                  <Badge variant="success">{user?.status}</Badge>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Authorized Businesses</CardTitle>
                <CardDescription>
                  Click a workspace to inspect its configured profile
                </CardDescription>
              </CardHeader>
              <CardContent>
                {businesses.length > 0 ? (
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {businesses.map((biz) => (
                      <li key={biz.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBusinessId(biz.id);
                            setSection('business-settings');
                          }}
                          className="flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-3 text-left text-sm transition-colors hover:bg-muted/40"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <Building2
                              className="h-4 w-4 shrink-0 text-primary"
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <p className="truncate font-medium">{biz.name}</p>
                              <p className="truncate font-mono text-xs text-muted-foreground">
                                /b/{biz.slug}
                              </p>
                            </div>
                          </div>
                          <BusinessStatusBadge status={biz.status} />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <EmptyState
                    title="No businesses assigned yet"
                    description="Your Super Admin will link a business workspace to this owner account."
                  />
                )}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Change Password</CardTitle>
                <CardDescription>
                  Requires your current password and invalidates all active sessions.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ChangePasswordForm />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Session Management</CardTitle>
                <CardDescription>
                  View active devices and revoke individual sessions or sign out everywhere.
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
            title={`${PLANNED_OWNER_SECTIONS[section].title} — ${PLANNED_OWNER_SECTIONS[section].phase}`}
            description={PLANNED_OWNER_SECTIONS[section].description}
          />
        </div>
      )}
    </OwnerShell>
  );
}
