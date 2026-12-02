'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  FolderOpen,
  ImageIcon,
  Layers,
  Plus,
  Search,
  Star,
} from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  DIETARY_TYPES,
  formatMoneyDisplay,
  type AdminBusinessDetailDto,
  type AvailabilityStatus,
  type DietaryType,
  type MenuItemDto,
} from '@snapscan/shared';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import {
  useAdminMenuCategoriesQuery,
  useAdminMenuItemsQuery,
  useArchiveMenuItemMutation,
  useDuplicateMenuItemMutation,
  useUpdateMenuItemAvailabilityMutation,
  useUpdateMenuItemStatusMutation,
} from '../hooks/use-menu-management';

export function MenuItemsDirectory({ business }: { business: AdminBusinessDetailDto }) {
  const businessId = business.id;
  const searchId = useId();
  const categoryFilterId = useId();
  const dietaryFilterId = useId();
  const availFilterId = useId();
  const includeArchivedId = useId();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [dietaryType, setDietaryType] = useState<'ALL' | DietaryType>('ALL');
  const [availabilityStatus, setAvailabilityStatus] = useState<'ALL' | AvailabilityStatus>('ALL');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<MenuItemDto | null>(null);

  const categoriesQuery = useAdminMenuCategoriesQuery(businessId, false);
  const itemsQuery = useAdminMenuItemsQuery(businessId, {
    page,
    limit: 20,
    search: search.trim() || undefined,
    categoryId: categoryId || undefined,
    dietaryType,
    availabilityStatus,
    includeArchived,
    sortBy: 'sortOrder',
    sortOrder: 'asc',
  });

  const updateAvailabilityMutation = useUpdateMenuItemAvailabilityMutation(businessId);
  const updateStatusMutation = useUpdateMenuItemStatusMutation(businessId);
  const duplicateMutation = useDuplicateMenuItemMutation(businessId);
  const archiveMutation = useArchiveMenuItemMutation(businessId);

  const categories = categoriesQuery.data ?? [];
  const data = itemsQuery.data;
  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">All Menu Items</CardTitle>
            <CardDescription>
              Server-paginated catalog across all categories ({data?.pagination.total ?? 0} matching
              items)
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5">
              <Switch
                id={includeArchivedId}
                checked={includeArchived}
                onCheckedChange={(checked) => {
                  setIncludeArchived(checked);
                  setPage(1);
                }}
              />
              <label
                htmlFor={includeArchivedId}
                className="text-xs font-medium text-muted-foreground"
              >
                Show Archived
              </label>
            </div>
            <Button size="sm" asChild disabled={categories.length === 0}>
              <Link href={`/admin/businesses/${businessId}/menu/items/new`}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Product
              </Link>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <search>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <label htmlFor={searchId} className="sr-only">
                  Search items
                </label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id={searchId}
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search name, slug, description..."
                  className="pl-9 text-xs"
                />
              </div>

              <div>
                <label htmlFor={categoryFilterId} className="sr-only">
                  Filter by category
                </label>
                <Select
                  id={categoryFilterId}
                  value={categoryId}
                  onChange={(e) => {
                    setCategoryId(e.target.value);
                    setPage(1);
                  }}
                  className="text-xs"
                >
                  <option value="">All Categories</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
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
                  onChange={(e) => {
                    setDietaryType(e.target.value as 'ALL' | DietaryType);
                    setPage(1);
                  }}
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
                  onChange={(e) => {
                    setAvailabilityStatus(e.target.value as 'ALL' | AvailabilityStatus);
                    setPage(1);
                  }}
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

          {itemsQuery.isLoading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="No menu items found"
              description="Try clearing search filters or add a new item."
            />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border">
              {items.map((item) => {
                const imgUrl = resolveMediaAssetUrl(item.imageAsset?.url);
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
                        {imgUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imgUrl}
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <DietaryIndicator dietaryType={item.dietaryType} />
                          <Link
                            href={`/admin/businesses/${businessId}/menu/items/${item.id}/edit`}
                            className="truncate text-sm font-semibold hover:text-primary hover:underline"
                          >
                            {item.name}
                          </Link>
                          <Badge variant="neutral" className="text-[10px]">
                            {item.categoryName}
                          </Badge>
                          {item.isFeatured ? <FeaturedBadge /> : null}
                          <AvailabilityBadge status={item.availabilityStatus} />
                          {item.archivedAt ? (
                            <Badge variant="error" className="text-[10px]">
                              Archived
                            </Badge>
                          ) : null}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          <span className="font-semibold text-foreground tabular-nums">
                            {item.pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                            {formatMoneyDisplay(item.basePrice, business.currency)}
                          </span>
                          {item.pricingType === 'VARIANT_BASED' ? (
                            <span className="inline-flex items-center gap-1">
                              <Layers className="h-3 w-3" aria-hidden="true" />
                              {item.variants.length} variants
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {!item.archivedAt ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <Select
                          aria-label={`Availability for ${item.name}`}
                          value={item.availabilityStatus}
                          onChange={(e) => {
                            void updateAvailabilityMutation
                              .mutateAsync({
                                itemId: item.id,
                                availabilityStatus: e.target.value as AvailabilityStatus,
                              })
                              .then(() => toast.success(`Updated "${item.name}"`))
                              .catch((err) =>
                                toast.error(err instanceof Error ? err.message : 'Update failed'),
                              );
                          }}
                          className="h-8 w-32 text-xs"
                        >
                          <option value="AVAILABLE">Available</option>
                          <option value="OUT_OF_STOCK">Out of Stock</option>
                          <option value="TEMPORARILY_UNAVAILABLE">Temp. Unavailable</option>
                        </Select>

                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          aria-label={`Toggle featured for ${item.name}`}
                          onClick={() => {
                            void updateStatusMutation
                              .mutateAsync({
                                itemId: item.id,
                                payload: { isFeatured: !item.isFeatured },
                              })
                              .then(() => toast.success(`Updated "${item.name}"`))
                              .catch((err) =>
                                toast.error(err instanceof Error ? err.message : 'Update failed'),
                              );
                          }}
                        >
                          <Star
                            className={`h-4 w-4 ${
                              item.isFeatured
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-muted-foreground'
                            }`}
                            aria-hidden="true"
                          />
                        </Button>

                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/admin/businesses/${businessId}/menu/items/${item.id}/edit`}>
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </Link>
                        </Button>

                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          aria-label={`Duplicate ${item.name}`}
                          onClick={() => {
                            void duplicateMutation
                              .mutateAsync(item.id)
                              .then((dup) => toast.success(`Duplicated "${dup.name}"`))
                              .catch((err) =>
                                toast.error(
                                  err instanceof Error ? err.message : 'Duplicate failed',
                                ),
                              );
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>

                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          aria-label={`Archive ${item.name}`}
                          onClick={() => setArchiveTarget(item)}
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}

          {data && data.pagination.totalPages > 1 ? (
            <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
              <span>
                Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
                items)
              </span>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= data.pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(data.pagination.totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(next) => {
          if (!next) setArchiveTarget(null);
        }}
        title={archiveTarget ? `Archive "${archiveTarget.name}"?` : 'Archive item?'}
        description="Archived products are excluded from your customer menu."
        confirmLabel="Archive Item"
        destructive
        isPending={archiveMutation.isPending}
        onConfirm={async () => {
          if (!archiveTarget) return;
          try {
            await archiveMutation.mutateAsync(archiveTarget.id);
            toast.success(`Archived "${archiveTarget.name}"`);
            setArchiveTarget(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Unable to archive item');
          }
        }}
      />
    </div>
  );
}
