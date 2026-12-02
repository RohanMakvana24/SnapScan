'use client';

import { useId, useMemo, useState } from 'react';
import { Eye, FolderOpen, ImageIcon, Info, Layers, Search, UtensilsCrossed } from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  DIETARY_TYPES,
  formatMoneyDisplay,
  type AvailabilityStatus,
  type DietaryType,
} from '@snapscan/shared';
import { OwnerShell } from '@/components/layouts/owner-shell';
import { EmptyState } from '@/components/shared/empty-state';
import {
  AvailabilityBadge,
  DIETARY_META,
  DietaryIndicator,
  FeaturedBadge,
} from '@/components/shared/menu-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { MenuPreviewSurface } from '@/features/menu-management/components/menu-preview-workspace';
import {
  useOwnerMenuBundleQuery,
  useOwnerMenuCategoriesQuery,
  useOwnerMenuItemsQuery,
} from '@/features/menu-management/hooks/use-menu-management';
import {
  useOwnerBusinessDetailQuery,
  useOwnerBusinessesQuery,
} from '@/features/owner-businesses/hooks/use-owner-businesses';
import { useOwnerWorkspaceStore } from '@/features/owner-businesses/stores/owner-workspace.store';
import { resolveMediaAssetUrl } from '@/lib/media-url';

export default function OwnerMenuPage() {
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

  const detailQuery = useOwnerBusinessDetailQuery(activeSelectedId);
  const categoriesQuery = useOwnerMenuCategoriesQuery(activeSelectedId);
  const bundleQuery = useOwnerMenuBundleQuery(activeSelectedId);

  const [viewTab, setViewTab] = useState<'catalog' | 'preview'>('catalog');
  const [categoryId, setCategoryId] = useState('');
  const [search, setSearch] = useState('');
  const [dietaryType, setDietaryType] = useState<'ALL' | DietaryType>('ALL');
  const [availabilityStatus, setAvailabilityStatus] = useState<'ALL' | AvailabilityStatus>('ALL');

  const itemsQuery = useOwnerMenuItemsQuery(activeSelectedId, {
    page: 1,
    limit: 100,
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    dietaryType,
    availabilityStatus,
    sortBy: 'sortOrder',
    sortOrder: 'asc',
  });

  const searchId = useId();
  const catFilterId = useId();
  const dietaryFilterId = useId();
  const availFilterId = useId();

  const categories = categoriesQuery.data ?? [];
  const items = itemsQuery.data?.items ?? [];
  const business = detailQuery.data;

  return (
    <OwnerShell
      activeSection="menu"
      businesses={businesses}
      selectedBusinessId={selectedSummary?.id ?? null}
      onSelectBusiness={(id) => setSelectedBusinessId(id)}
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">My Digital Menu</h1>
            <p className="text-sm text-muted-foreground">
              Read-only view of your configured categories, products, variants, and availability.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/30 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={viewTab === 'catalog' ? 'secondary' : 'ghost'}
              onClick={() => setViewTab('catalog')}
            >
              <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
              Catalog View
            </Button>
            <Button
              type="button"
              size="sm"
              variant={viewTab === 'preview' ? 'secondary' : 'ghost'}
              onClick={() => setViewTab('preview')}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              Menu Preview
            </Button>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Menu items and categories are currently curated by your SnapScan administrator.
            Conversational AI menu editing will unlock in Phase 07.
          </p>
        </div>

        {!activeSelectedId ? (
          <EmptyState
            icon={<FolderOpen className="h-6 w-6" />}
            title="No active business workspace selected"
            description="Select an active business from the workspace switcher to inspect its menu."
          />
        ) : viewTab === 'preview' ? (
          bundleQuery.isLoading || !bundleQuery.data || !business ? (
            <Skeleton className="mx-auto h-[500px] max-w-md rounded-2xl" />
          ) : (
            <MenuPreviewSurface
              businessName={business.name}
              tagline={business.tagline}
              currency={business.currency}
              logoUrl={business.branding?.logoUrl}
              coverUrl={business.branding?.coverUrl}
              primaryColor={business.branding?.primaryColor}
              appearanceMode={business.branding?.appearanceMode}
              bundle={bundleQuery.data}
              device="mobile"
            />
          )
        ) : (
          <div className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  {business?.name ?? selectedSummary?.name} — Catalog ({items.length} items)
                </CardTitle>
                <CardDescription>{categories.length} active categories configured</CardDescription>
              </CardHeader>
              <CardContent>
                <search>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="relative">
                      <label htmlFor={searchId} className="sr-only">
                        Search menu items
                      </label>
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <Input
                        id={searchId}
                        type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search dish or service..."
                        className="pl-9 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor={catFilterId} className="sr-only">
                        Filter by category
                      </label>
                      <Select
                        id={catFilterId}
                        value={categoryId}
                        onChange={(e) => setCategoryId(e.target.value)}
                        className="text-xs"
                      >
                        <option value="">All Categories</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.itemCount})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor={dietaryFilterId} className="sr-only">
                        Filter by dietary type
                      </label>
                      <Select
                        id={dietaryFilterId}
                        value={dietaryType}
                        onChange={(e) => setDietaryType(e.target.value as 'ALL' | DietaryType)}
                        className="text-xs"
                      >
                        <option value="ALL">All Dietary Types</option>
                        {DIETARY_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {DIETARY_META[type].label}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <label htmlFor={availFilterId} className="sr-only">
                        Filter by availability
                      </label>
                      <Select
                        id={availFilterId}
                        value={availabilityStatus}
                        onChange={(e) =>
                          setAvailabilityStatus(e.target.value as 'ALL' | AvailabilityStatus)
                        }
                        className="text-xs"
                      >
                        <option value="ALL">All Availability</option>
                        {AVAILABILITY_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                </search>
              </CardContent>
            </Card>

            {itemsQuery.isLoading ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-56 w-full rounded-xl" />
                <Skeleton className="h-56 w-full rounded-xl" />
                <Skeleton className="h-56 w-full rounded-xl" />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                icon={<FolderOpen className="h-6 w-6" />}
                title="No items found"
                description="No menu items match the selected filters."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => {
                  const img = resolveMediaAssetUrl(item.imageAsset?.url);
                  const currency = business?.currency ?? 'INR';
                  return (
                    <Card key={item.id} className="overflow-hidden">
                      <div className="relative flex h-36 w-full items-center justify-center bg-muted">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
                        )}
                        <div className="absolute right-2.5 top-2.5 flex gap-1">
                          {item.isFeatured ? <FeaturedBadge /> : null}
                          {!item.isActive ? (
                            <Badge variant="neutral" className="bg-background/90 text-[10px]">
                              Hidden
                            </Badge>
                          ) : null}
                        </div>
                      </div>
                      <CardContent className="space-y-2 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-medium text-muted-foreground">
                              {item.categoryName}
                            </p>
                            <div className="mt-0.5 flex items-center gap-1.5">
                              <DietaryIndicator dietaryType={item.dietaryType} />
                              <h2 className="truncate text-sm font-semibold">{item.name}</h2>
                            </div>
                          </div>
                          <AvailabilityBadge status={item.availabilityStatus} />
                        </div>

                        {item.description ? (
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {item.description}
                          </p>
                        ) : null}

                        <div className="flex flex-wrap items-baseline gap-2 pt-1">
                          <span className="text-sm font-bold tabular-nums">
                            {item.pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                            {formatMoneyDisplay(item.basePrice, currency)}
                          </span>
                          {item.compareAtPrice ? (
                            <span className="text-xs text-muted-foreground line-through tabular-nums">
                              {formatMoneyDisplay(item.compareAtPrice, currency)}
                            </span>
                          ) : null}
                          {item.unitLabel ? (
                            <span className="text-[11px] text-muted-foreground">
                              / {item.unitLabel}
                            </span>
                          ) : null}
                        </div>

                        {item.variants.length > 0 ? (
                          <div className="space-y-1 border-t border-border pt-2">
                            <p className="flex items-center gap-1 text-[11px] font-medium text-muted-foreground">
                              <Layers className="h-3 w-3" aria-hidden="true" />
                              Variants ({item.variants.length})
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {item.variants.map((v) => (
                                <span
                                  key={v.id}
                                  className="rounded border border-border bg-muted/40 px-2 py-0.5 text-[11px] tabular-nums"
                                >
                                  {v.name}: {formatMoneyDisplay(v.price, currency)}
                                </span>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </OwnerShell>
  );
}
