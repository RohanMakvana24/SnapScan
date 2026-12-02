'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Building2, ExternalLink, Plus, Search, SlidersHorizontal } from 'lucide-react';
import type { BusinessStatus, PublicationStatus } from '@snapscan/shared';
import { AdminShell } from '@/components/layouts/admin-shell';
import { EmptyState } from '@/components/shared/empty-state';
import { BusinessStatusBadge, PublicationStatusBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import {
  useAdminBusinessesQuery,
  useBusinessCategoriesQuery,
} from '@/features/admin-businesses/hooks/use-admin-businesses';
import { resolveMediaAssetUrl } from '@/lib/media-url';

export default function AdminBusinessesPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | BusinessStatus>('ALL');
  const [publicationFilter, setPublicationFilter] = useState<'ALL' | PublicationStatus>('ALL');
  const [categoryId, setCategoryId] = useState('');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'createdAt' | 'name' | 'updatedAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const categoriesQuery = useBusinessCategoriesQuery();
  const businessesQuery = useAdminBusinessesQuery({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: statusFilter,
    publicationStatus: publicationFilter,
    categoryId: categoryId || undefined,
    includeArchived,
    sortBy,
    sortOrder,
  });

  const data = businessesQuery.data;
  const summary = data?.summary;
  const items = data?.items ?? [];
  const pagination = data?.pagination;

  return (
    <AdminShell activeSection="businesses">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Businesses</h1>
            <p className="text-sm text-muted-foreground">
              Onboard tenant workspaces, manage branding, lifecycle status, and public URLs.
            </p>
          </div>
          <Button asChild>
            <Link href="/admin/businesses/new">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Onboard Business
            </Link>
          </Button>
        </div>

        {/* Summary strip */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="p-4 pb-1">
              <CardDescription>Total</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{summary?.total ?? '—'}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="p-4 pb-1">
              <CardDescription>Active</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-[var(--status-success)]">
                {summary?.active ?? '—'}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="p-4 pb-1">
              <CardDescription>Published Live</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-primary">
                {summary?.published ?? '—'}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="p-4 pb-1">
              <CardDescription>Drafts</CardDescription>
              <CardTitle className="text-2xl tabular-nums">{summary?.draft ?? '—'}</CardTitle>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader className="p-4 pb-1">
              <CardDescription>Suspended / Inactive</CardDescription>
              <CardTitle className="text-2xl tabular-nums text-[var(--status-warning)]">
                {summary ? summary.suspended + summary.inactive : '—'}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder="Search by business name, slug, or city..."
                aria-label="Search businesses"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select
              aria-label="Filter by operational status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | BusinessStatus);
                setPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>

            <Select
              aria-label="Filter by publication status"
              value={publicationFilter}
              onChange={(e) => {
                setPublicationFilter(e.target.value as 'ALL' | PublicationStatus);
                setPage(1);
              }}
            >
              <option value="ALL">All Visibility</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="UNPUBLISHED">Unpublished</option>
            </Select>

            <Select
              aria-label="Filter by category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Categories</option>
              {(categoriesQuery.data ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </Select>

            <Select
              aria-label="Sort businesses"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(':') as [
                  'createdAt' | 'name' | 'updatedAt',
                  'asc' | 'desc',
                ];
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="createdAt:asc">Oldest First</option>
              <option value="name:asc">Name (A–Z)</option>
              <option value="updatedAt:desc">Recently Updated</option>
            </Select>

            <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-6">
              <Switch
                checked={includeArchived}
                aria-label="Show archived businesses"
                onCheckedChange={(checked) => {
                  setIncludeArchived(checked);
                  setPage(1);
                }}
              />
              <span className="text-xs text-muted-foreground">Include archived businesses</span>
            </div>
          </CardContent>
        </Card>

        {/* Directory list */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle id="businesses-table-heading" className="text-base">
                Workspace Directory
              </CardTitle>
              <CardDescription>
                {pagination
                  ? `Showing ${items.length} of ${pagination.total} matching businesses`
                  : 'Loading workspace directory...'}
              </CardDescription>
            </div>
            <SlidersHorizontal className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          </CardHeader>

          <CardContent className="p-0">
            {businessesQuery.isLoading ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Building2 className="h-5 w-5" aria-hidden="true" />}
                  title="No matching businesses found"
                  description="Adjust your search filters or onboard a new business to get started."
                  action={
                    <Button asChild>
                      <Link href="/admin/businesses/new">
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Onboard First Business
                      </Link>
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                {/* Desktop semantic table */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="businesses-table-heading"
                  className="hidden overflow-x-auto md:block"
                >
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-y border-border bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="px-5 py-3">
                          Business
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Category
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Owners
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Status
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Visibility
                        </th>
                        <th scope="col" className="px-5 py-3 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {items.map((biz) => {
                        const logoSrc = resolveMediaAssetUrl(biz.branding?.logoUrl);
                        return (
                          <tr key={biz.id} className="transition-colors hover:bg-muted/25">
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-3">
                                <div
                                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border text-xs font-bold text-white"
                                  style={{
                                    backgroundColor: logoSrc
                                      ? '#ffffff'
                                      : (biz.branding?.primaryColor ?? '#0F766E'),
                                  }}
                                >
                                  {logoSrc ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={logoSrc}
                                      alt={`${biz.name} logo`}
                                      className="h-full w-full object-contain p-0.5"
                                    />
                                  ) : (
                                    biz.name.slice(0, 2).toUpperCase()
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <Link
                                    href={`/admin/businesses/${biz.id}`}
                                    className="font-semibold text-foreground hover:text-primary"
                                  >
                                    {biz.name}
                                  </Link>
                                  <p className="font-mono text-xs text-muted-foreground">
                                    /b/{biz.slug}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-muted-foreground">
                              {biz.category?.name ?? '—'}
                            </td>
                            <td className="px-4 py-3.5">
                              {biz.owners.length > 0 ? (
                                <div className="space-y-0.5 text-xs">
                                  <p className="font-medium text-foreground">
                                    {biz.owners[0]!.fullName}
                                  </p>
                                  {biz.owners.length > 1 ? (
                                    <p className="text-muted-foreground">
                                      +{biz.owners.length - 1} more owner(s)
                                    </p>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-xs text-[var(--status-warning)]">
                                  Unassigned
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <BusinessStatusBadge
                                status={biz.status}
                                archivedAt={biz.archivedAt}
                              />
                            </td>
                            <td className="px-4 py-3.5">
                              <PublicationStatusBadge status={biz.publicationStatus} />
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {biz.status === 'ACTIVE' &&
                                biz.publicationStatus === 'PUBLISHED' &&
                                !biz.archivedAt ? (
                                  <Button variant="ghost" size="icon" asChild>
                                    <Link
                                      href={`/b/${biz.slug}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      aria-label={`Open public page for ${biz.name}`}
                                    >
                                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                                    </Link>
                                  </Button>
                                ) : null}
                                <Button variant="outline" size="sm" asChild>
                                  <Link href={`/admin/businesses/${biz.id}`}>Manage</Link>
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile card stack */}
                <div className="divide-y divide-border md:hidden">
                  {items.map((biz) => (
                    <div key={biz.id} className="space-y-2.5 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/admin/businesses/${biz.id}`}
                            className="font-semibold text-foreground hover:text-primary"
                          >
                            {biz.name}
                          </Link>
                          <p className="font-mono text-xs text-muted-foreground">
                            /b/{biz.slug} · {biz.category?.name ?? 'Uncategorized'}
                          </p>
                        </div>
                        <Button variant="outline" size="sm" asChild>
                          <Link href={`/admin/businesses/${biz.id}`}>Manage</Link>
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BusinessStatusBadge status={biz.status} archivedAt={biz.archivedAt} />
                        <PublicationStatusBadge status={biz.publicationStatus} />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {pagination && pagination.totalPages > 1 ? (
                  <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
                    <span>
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pagination.page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
