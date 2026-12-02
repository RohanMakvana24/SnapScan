'use client';

import { useMemo } from 'react';
import { ExternalLink, Info, Share2 } from 'lucide-react';
import { OwnerShell } from '@/components/layouts/owner-shell';
import { EmptyState } from '@/components/shared/empty-state';
import { SocialPlatformBadge } from '@/components/shared/menu-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useOwnerSocialLinksQuery } from '@/features/menu-management/hooks/use-menu-management';
import { useOwnerBusinessesQuery } from '@/features/owner-businesses/hooks/use-owner-businesses';
import { useOwnerWorkspaceStore } from '@/features/owner-businesses/stores/owner-workspace.store';

export default function OwnerSocialMediaPage() {
  const businessesQuery = useOwnerBusinessesQuery();
  const businesses = useMemo(() => businessesQuery.data ?? [], [businessesQuery.data]);
  const selectedBusinessId = useOwnerWorkspaceStore((s) => s.selectedBusinessId);
  const setSelectedBusinessId = useOwnerWorkspaceStore((s) => s.setSelectedBusinessId);

  const selectedSummary = useMemo(() => {
    if (selectedBusinessId) {
      const explicit = businesses.find((b) => b.id === selectedBusinessId);
      if (explicit) return explicit;
    }
    return businesses.find((b) => b.status === 'ACTIVE') ?? businesses[0] ?? null;
  }, [businesses, selectedBusinessId]);

  const activeSelectedId =
    selectedSummary && selectedSummary.status === 'ACTIVE' ? selectedSummary.id : null;

  const linksQuery = useOwnerSocialLinksQuery(activeSelectedId);
  const links = linksQuery.data ?? [];
  const activeLinks = links.filter((l) => l.isActive);

  return (
    <OwnerShell
      activeSection="social"
      businesses={businesses}
      selectedBusinessId={selectedSummary?.id ?? null}
      onSelectBusiness={(id) => setSelectedBusinessId(id)}
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Social Media Links</h1>
          <p className="text-sm text-muted-foreground">
            Read-only overview of social channels linked to your digital QR page.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Social links are currently managed by your SnapScan administrator. Owner-side AI updates
            will arrive in Phase 07.
          </p>
        </div>

        {!activeSelectedId ? (
          <EmptyState
            icon={<Share2 className="h-6 w-6" />}
            title="No active business workspace selected"
            description="Select an active business from the workspace switcher to view its social links."
          />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Configured Channels ({links.length})</CardTitle>
                <CardDescription>Active links appear on your customer QR page.</CardDescription>
              </CardHeader>
              <CardContent>
                {linksQuery.isLoading ? (
                  <div className="space-y-2.5">
                    <Skeleton className="h-14 w-full" />
                    <Skeleton className="h-14 w-full" />
                  </div>
                ) : links.length === 0 ? (
                  <EmptyState
                    icon={<Share2 className="h-6 w-6" />}
                    title="No social links configured"
                    description="Ask your SnapScan administrator to add your Instagram, WhatsApp, or website links."
                  />
                ) : (
                  <div className="space-y-2.5">
                    {links.map((link) => (
                      <div
                        key={link.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <SocialPlatformBadge platform={link.platform} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-semibold">{link.label}</span>
                              <Badge
                                variant={link.isActive ? 'success' : 'neutral'}
                                className="text-[10px]"
                              >
                                {link.isActive ? 'Active' : 'Disabled'}
                              </Badge>
                            </div>
                            <p className="truncate font-mono text-xs text-muted-foreground">
                              {link.url}
                            </p>
                          </div>
                        </div>

                        <Button size="sm" variant="outline" asChild>
                          <a href={link.url} target="_blank" rel="noreferrer">
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Open
                          </a>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Customer Preview</CardTitle>
                <CardDescription>{activeLinks.length} active links visible</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 rounded-2xl border border-border bg-muted/20 p-4">
                  {activeLinks.length === 0 ? (
                    <p className="py-4 text-center text-xs text-muted-foreground">
                      No active links currently visible to customers.
                    </p>
                  ) : (
                    activeLinks.map((link) => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-medium hover:bg-muted/50"
                      >
                        <span className="flex items-center gap-2">
                          <SocialPlatformBadge platform={link.platform} />
                          <span>{link.label}</span>
                        </span>
                        <ExternalLink
                          className="h-3.5 w-3.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                      </a>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </OwnerShell>
  );
}
