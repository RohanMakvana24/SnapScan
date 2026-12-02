'use client';

import Link from 'next/link';
import { useId, useMemo, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FolderOpen,
  GripVertical,
  ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  Search,
  Star,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  BULK_ITEM_ACTIONS,
  DIETARY_TYPES,
  formatMoneyDisplay,
  type AdminBusinessDetailDto,
  type AvailabilityStatus,
  type BulkItemAction,
  type DietaryType,
  type MenuCategoryDto,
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
import { Card, CardContent } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { SheetDrawer } from '@/components/ui/drawer';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/hooks/use-toast';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import {
  useAdminMenuCategoriesQuery,
  useAdminMenuItemsQuery,
  useArchiveMenuItemMutation,
  useBulkUpdateMenuItemsMutation,
  useDuplicateMenuItemMutation,
  useReorderMenuCategoriesMutation,
  useReorderMenuItemsMutation,
  useUpdateMenuItemAvailabilityMutation,
  useUpdateMenuItemMutation,
  useUpdateMenuItemStatusMutation,
} from '../hooks/use-menu-management';
import { ArchiveCategoryDialog, CategoryFormDialog } from './menu-category-manager';
import { MenuItemEditor } from './menu-item-editor';

const BULK_ACTION_LABELS: Record<BulkItemAction, string> = {
  ENABLE: 'Enable (Show on Menu)',
  DISABLE: 'Disable (Hide from Menu)',
  MARK_AVAILABLE: 'Mark Available',
  MARK_OUT_OF_STOCK: 'Mark Out of Stock',
  MOVE_CATEGORY: 'Move to Category',
  INCREASE_PRICE_AMOUNT: 'Increase Price (Fixed Amount)',
  DECREASE_PRICE_AMOUNT: 'Decrease Price (Fixed Amount)',
  INCREASE_PRICE_PERCENT: 'Increase Price (%)',
  DECREASE_PRICE_PERCENT: 'Decrease Price (%)',
};

function SortableSidebarCategory({
  category,
  selected,
  index,
  total,
  onSelect,
  onMove,
  onEdit,
  onArchive,
}: {
  category: MenuCategoryDto;
  selected: boolean;
  index: number;
  total: number;
  onSelect: () => void;
  onMove: (from: number, to: number) => void;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: category.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group flex items-center gap-1 rounded-lg border px-2 py-1.5 transition-colors',
        selected
          ? 'border-primary/40 bg-accent text-accent-foreground'
          : 'border-transparent hover:bg-muted/70',
        isDragging ? 'z-20 bg-card shadow-md ring-2 ring-primary/30' : '',
      )}
    >
      <button
        type="button"
        aria-label={`Drag to reorder ${category.name}`}
        className="shrink-0 cursor-grab rounded p-0.5 text-muted-foreground hover:text-foreground active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-xs font-medium"
      >
        <span
          className={cn('truncate', !category.isActive ? 'text-muted-foreground line-through' : '')}
        >
          {category.name}
        </span>
        <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground tabular-nums">
          {category.itemCount}
        </span>
      </button>

      <div className="hidden shrink-0 items-center gap-0.5 group-focus-within:flex group-hover:flex">
        <button
          type="button"
          aria-label={`Move ${category.name} up`}
          disabled={index === 0}
          onClick={() => onMove(index, index - 1)}
          className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30"
        >
          <ArrowUp className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Move ${category.name} down`}
          disabled={index === total - 1}
          onClick={() => onMove(index, index + 1)}
          className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30"
        >
          <ArrowDown className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Edit ${category.name}`}
          onClick={onEdit}
          className="rounded p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
        >
          <Pencil className="h-3 w-3" aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Archive ${category.name}`}
          onClick={onArchive}
          className="rounded p-0.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Archive className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

function SortableMenuItemCard({
  item,
  currency,
  viewMode,
  canReorder,
  index,
  total,
  selected,
  onToggleSelect,
  onMove,
  onQuickEdit,
  onSaveInlinePrice,
  onAvailabilityChange,
  onToggleFeatured,
  onToggleActive,
  onDuplicate,
  onArchive,
  businessId,
}: {
  item: MenuItemDto;
  currency: string;
  viewMode: 'grid' | 'list';
  canReorder: boolean;
  index: number;
  total: number;
  selected: boolean;
  onToggleSelect: () => void;
  onMove: (from: number, to: number) => void;
  onQuickEdit: () => void;
  onSaveInlinePrice: (nextPrice: string) => Promise<void>;
  onAvailabilityChange: (nextStatus: AvailabilityStatus) => void;
  onToggleFeatured: () => void;
  onToggleActive: () => void;
  onDuplicate: () => void;
  onArchive: () => void;
  businessId: string;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    disabled: !canReorder,
  });

  const [editingPrice, setEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState(item.basePrice);
  const [savingPrice, setSavingPrice] = useState(false);

  const imageUrl = resolveMediaAssetUrl(item.imageAsset?.url);

  const commitInlinePrice = async () => {
    const trimmed = priceDraft.trim();
    if (!trimmed) {
      setEditingPrice(false);
      return;
    }
    setSavingPrice(true);
    try {
      await onSaveInlinePrice(trimmed);
      setEditingPrice(false);
    } finally {
      setSavingPrice(false);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'group rounded-xl border border-border bg-card transition-shadow',
        selected ? 'border-primary ring-1 ring-primary/40' : '',
        isDragging ? 'z-20 shadow-lg ring-2 ring-primary/40' : '',
        viewMode === 'list' ? 'p-3' : 'flex flex-col overflow-hidden',
      )}
    >
      {viewMode === 'grid' ? (
        <>
          <div className="relative flex h-40 w-full items-center justify-center bg-muted">
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="h-6 w-6 text-muted-foreground" aria-hidden="true" />
            )}

            <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
              <input
                type="checkbox"
                aria-label={`Select ${item.name}`}
                checked={selected}
                onChange={onToggleSelect}
                className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
              />
              {canReorder ? (
                <button
                  type="button"
                  aria-label={`Drag to reorder ${item.name}`}
                  className="cursor-grab rounded-md bg-background/85 p-1 text-muted-foreground shadow-xs hover:text-foreground active:cursor-grabbing"
                  {...attributes}
                  {...listeners}
                >
                  <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="absolute right-2.5 top-2.5 flex items-center gap-1">
              {item.isFeatured ? <FeaturedBadge /> : null}
              {!item.isActive ? (
                <Badge variant="neutral" className="bg-background/90 text-[10px]">
                  Hidden
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between gap-3 p-3.5">
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {item.categoryName}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <DietaryIndicator dietaryType={item.dietaryType} />
                    <button
                      type="button"
                      onClick={onQuickEdit}
                      className="truncate text-left text-sm font-semibold text-foreground hover:text-primary hover:underline"
                    >
                      {item.name}
                    </button>
                  </div>
                </div>
                <AvailabilityBadge status={item.availabilityStatus} />
              </div>

              {item.description ? (
                <p className="line-clamp-2 text-xs text-muted-foreground">{item.description}</p>
              ) : null}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {editingPrice && item.pricingType === 'FIXED' ? (
                  <div className="flex items-center gap-1">
                    <Input
                      type="text"
                      inputMode="decimal"
                      aria-label={`Edit price for ${item.name}`}
                      value={priceDraft}
                      onChange={(e) => setPriceDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void commitInlinePrice();
                        } else if (e.key === 'Escape') {
                          setEditingPrice(false);
                          setPriceDraft(item.basePrice);
                        }
                      }}
                      className="h-7 w-24 text-xs tabular-nums"
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="secondary"
                      className="h-7 w-7"
                      disabled={savingPrice}
                      aria-label="Save price"
                      onClick={() => void commitInlinePrice()}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label="Cancel price edit"
                      onClick={() => {
                        setEditingPrice(false);
                        setPriceDraft(item.basePrice);
                      }}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (item.pricingType === 'FIXED') {
                        setPriceDraft(item.basePrice);
                        setEditingPrice(true);
                      } else {
                        onQuickEdit();
                      }
                    }}
                    title={
                      item.pricingType === 'FIXED'
                        ? 'Click to quick-edit price'
                        : 'Click to edit variant pricing'
                    }
                    className="inline-flex items-baseline gap-1.5 rounded-md px-1.5 py-0.5 text-left hover:bg-muted"
                  >
                    <span className="text-sm font-bold text-foreground tabular-nums">
                      {item.pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                      {formatMoneyDisplay(item.basePrice, currency)}
                    </span>
                    {item.compareAtPrice ? (
                      <span className="text-xs text-muted-foreground line-through tabular-nums">
                        {formatMoneyDisplay(item.compareAtPrice, currency)}
                      </span>
                    ) : null}
                    {item.unitLabel ? (
                      <span className="text-[11px] text-muted-foreground">/ {item.unitLabel}</span>
                    ) : null}
                  </button>
                )}

                {item.pricingType === 'VARIANT_BASED' ? (
                  <Badge variant="neutral" className="gap-1 text-[10px]">
                    <Layers className="h-3 w-3" aria-hidden="true" />
                    {item.variants.length} variant{item.variants.length === 1 ? '' : 's'}
                  </Badge>
                ) : null}
              </div>
            </div>

            <div className="space-y-2 border-t border-border pt-2.5">
              <div className="flex items-center justify-between gap-2">
                <Select
                  aria-label={`Availability for ${item.name}`}
                  value={item.availabilityStatus}
                  onChange={(e) => onAvailabilityChange(e.target.value as AvailabilityStatus)}
                  className="h-8 w-36 text-xs"
                >
                  <option value="AVAILABLE">Available</option>
                  <option value="OUT_OF_STOCK">Out of Stock</option>
                  <option value="TEMPORARILY_UNAVAILABLE">Temp. Unavailable</option>
                </Select>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className={cn(
                      'h-7 w-7',
                      item.isFeatured ? 'text-amber-500' : 'text-muted-foreground',
                    )}
                    aria-label={item.isFeatured ? `Unfeature ${item.name}` : `Feature ${item.name}`}
                    onClick={onToggleFeatured}
                  >
                    <Star
                      className={cn('h-3.5 w-3.5', item.isFeatured ? 'fill-current' : '')}
                      aria-hidden="true"
                    />
                  </Button>
                  <Switch
                    aria-label={`Toggle menu visibility for ${item.name}`}
                    checked={item.isActive}
                    onCheckedChange={onToggleActive}
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                {canReorder ? (
                  <div className="flex items-center gap-0.5">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`Move ${item.name} up`}
                      disabled={index === 0}
                      onClick={() => onMove(index, index - 1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7"
                      aria-label={`Move ${item.name} down`}
                      disabled={index === total - 1}
                      onClick={() => onMove(index, index + 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 px-2 text-xs"
                    onClick={onQuickEdit}
                  >
                    <Edit3 className="h-3 w-3" aria-hidden="true" />
                    Quick Edit
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    asChild
                    title="Open full page editor"
                  >
                    <Link
                      href={`/admin/businesses/${businessId}/menu/items/${item.id}/edit`}
                      aria-label={`Open full editor for ${item.name}`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7"
                    aria-label={`Duplicate ${item.name}`}
                    onClick={onDuplicate}
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    aria-label={`Archive ${item.name}`}
                    onClick={onArchive}
                  >
                    <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* List View */
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <input
              type="checkbox"
              aria-label={`Select ${item.name}`}
              checked={selected}
              onChange={onToggleSelect}
              className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
            />
            {canReorder ? (
              <button
                type="button"
                aria-label={`Drag to reorder ${item.name}`}
                className="cursor-grab rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
                {...attributes}
                {...listeners}
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}

            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={imageUrl} alt={item.name} className="h-full w-full object-cover" />
              ) : (
                <ImageIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <DietaryIndicator dietaryType={item.dietaryType} />
                <button
                  type="button"
                  onClick={onQuickEdit}
                  className="truncate text-left text-sm font-semibold hover:text-primary hover:underline"
                >
                  {item.name}
                </button>
                <Badge variant="neutral" className="text-[10px]">
                  {item.categoryName}
                </Badge>
                {item.isFeatured ? <FeaturedBadge /> : null}
                <AvailabilityBadge status={item.availabilityStatus} />
                {!item.isActive ? (
                  <Badge variant="neutral" className="text-[10px] text-muted-foreground">
                    Hidden
                  </Badge>
                ) : null}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground tabular-nums">
                  {item.pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                  {formatMoneyDisplay(item.basePrice, currency)}
                </span>
                {item.pricingType === 'VARIANT_BASED' ? (
                  <span>({item.variants.length} variants)</span>
                ) : null}
                {item.unitLabel ? <span>· {item.unitLabel}</span> : null}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label={`Availability for ${item.name}`}
              value={item.availabilityStatus}
              onChange={(e) => onAvailabilityChange(e.target.value as AvailabilityStatus)}
              className="h-8 w-32 text-xs"
            >
              <option value="AVAILABLE">Available</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
              <option value="TEMPORARILY_UNAVAILABLE">Temp. Unavailable</option>
            </Select>
            <Switch
              aria-label={`Toggle menu visibility for ${item.name}`}
              checked={item.isActive}
              onCheckedChange={onToggleActive}
            />
            {canReorder ? (
              <div className="flex items-center">
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  aria-label={`Move ${item.name} up`}
                  disabled={index === 0}
                  onClick={() => onMove(index, index - 1)}
                >
                  <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  aria-label={`Move ${item.name} down`}
                  disabled={index === total - 1}
                  onClick={() => onMove(index, index + 1)}
                >
                  <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
            <Button type="button" size="sm" variant="outline" onClick={onQuickEdit}>
              Edit
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8"
              aria-label={`Duplicate ${item.name}`}
              onClick={onDuplicate}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
              aria-label={`Archive ${item.name}`}
              onClick={onArchive}
            >
              <Archive className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function MenuBuilderWorkspace({ business }: { business: AdminBusinessDetailDto }) {
  const businessId = business.id;
  const searchInputId = useId();
  const dietaryFilterId = useId();
  const availFilterId = useId();
  const featuredFilterId = useId();
  const sortSelectId = useId();
  const bulkActionId = useId();
  const bulkTargetCatId = useId();
  const bulkAmountId = useId();

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [dietaryType, setDietaryType] = useState<'ALL' | DietaryType>('ALL');
  const [availabilityStatus, setAvailabilityStatus] = useState<'ALL' | AvailabilityStatus>('ALL');
  const [isFeatured, setIsFeatured] = useState<'ALL' | 'true' | 'false'>('ALL');
  const [sortBy, setSortBy] = useState<'sortOrder' | 'name' | 'basePrice' | 'createdAt'>(
    'sortOrder',
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkAction, setBulkAction] = useState<BulkItemAction>('MARK_AVAILABLE');
  const [bulkTargetCategoryId, setBulkTargetCategoryId] = useState('');
  const [bulkAmount, setBulkAmount] = useState('');
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);

  const [categoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategoryDto | null>(null);
  const [archiveCategoryTarget, setArchiveCategoryTarget] = useState<MenuCategoryDto | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDto | null>(null);
  const [archiveItemTarget, setArchiveItemTarget] = useState<MenuItemDto | null>(null);

  const categoriesQuery = useAdminMenuCategoriesQuery(businessId, false);
  const itemsQuery = useAdminMenuItemsQuery(businessId, {
    page: 1,
    limit: 100,
    search: search.trim() || undefined,
    categoryId: selectedCategoryId || undefined,
    dietaryType,
    availabilityStatus,
    isFeatured,
    includeArchived: false,
    sortBy,
    sortOrder,
  });

  const reorderCategoriesMutation = useReorderMenuCategoriesMutation(businessId);
  const reorderItemsMutation = useReorderMenuItemsMutation(businessId);
  const updateItemMutation = useUpdateMenuItemMutation(businessId);
  const updateAvailabilityMutation = useUpdateMenuItemAvailabilityMutation(businessId);
  const updateStatusMutation = useUpdateMenuItemStatusMutation(businessId);
  const duplicateItemMutation = useDuplicateMenuItemMutation(businessId);
  const archiveItemMutation = useArchiveMenuItemMutation(businessId);
  const bulkUpdateMutation = useBulkUpdateMenuItemsMutation(businessId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const categories = useMemo(() => categoriesQuery.data ?? [], [categoriesQuery.data]);
  const items = useMemo(() => itemsQuery.data?.items ?? [], [itemsQuery.data]);
  const totalItemCountAllCategories = useMemo(
    () => categories.reduce((sum, c) => sum + c.itemCount, 0),
    [categories],
  );

  const canReorderItems =
    Boolean(selectedCategoryId) &&
    !search.trim() &&
    dietaryType === 'ALL' &&
    availabilityStatus === 'ALL' &&
    isFeatured === 'ALL' &&
    sortBy === 'sortOrder' &&
    sortOrder === 'asc' &&
    !reorderItemsMutation.isPending;

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const needsAmount =
    bulkAction === 'INCREASE_PRICE_AMOUNT' ||
    bulkAction === 'DECREASE_PRICE_AMOUNT' ||
    bulkAction === 'INCREASE_PRICE_PERCENT' ||
    bulkAction === 'DECREASE_PRICE_PERCENT';

  const persistCategoryOrder = async (nextOrdered: MenuCategoryDto[]) => {
    try {
      await reorderCategoriesMutation.mutateAsync(nextOrdered.map((c) => c.id));
      toast.success('Categories reordered');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reorder categories');
    }
  };

  const handleCategoryDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = categories.findIndex((c) => c.id === active.id);
    const newIndex = categories.findIndex((c) => c.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    void persistCategoryOrder(arrayMove(categories, oldIndex, newIndex));
  };

  const persistItemOrder = async (nextOrdered: MenuItemDto[]) => {
    try {
      await reorderItemsMutation.mutateAsync({
        categoryId: selectedCategoryId || undefined,
        orderedIds: nextOrdered.map((i) => i.id),
      });
      toast.success('Product display order saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reorder products');
    }
  };

  const handleItemDragEnd = (event: DragEndEvent) => {
    if (!canReorderItems) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = items.findIndex((i) => i.id === active.id);
    const newIndex = items.findIndex((i) => i.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    void persistItemOrder(arrayMove(items, oldIndex, newIndex));
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleBulkConfirm = async () => {
    try {
      const res = await bulkUpdateMutation.mutateAsync({
        itemIds: selectedArray,
        action: bulkAction,
        targetCategoryId:
          bulkAction === 'MOVE_CATEGORY' ? bulkTargetCategoryId || categories[0]?.id : undefined,
        amountOrPercent: needsAmount ? bulkAmount.trim() : undefined,
        confirm: true,
      });
      toast.success(`Updated ${res.updatedCount} menu item(s)`);
      setBulkConfirmOpen(false);
      setSelectedIds(new Set());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Bulk update failed');
    }
  };

  const activeCategoryName = selectedCategoryId
    ? (categories.find((c) => c.id === selectedCategoryId)?.name ?? 'Selected Category')
    : 'All Categories';

  return (
    <div className="space-y-5">
      {/* Top Action & Metric Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <UtensilsCrossed className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Digital Menu Builder</h2>
            <p className="text-xs text-muted-foreground">
              {categories.length} active categories · {totalItemCountAllCategories} items total
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setEditingCategory(null);
              setCategoryDialogOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Category
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={categories.length === 0}
            onClick={() => {
              setEditingItem(null);
              setDrawerOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Quick Add Item
          </Button>
          <Button size="sm" asChild disabled={categories.length === 0}>
            <Link href={`/admin/businesses/${businessId}/menu/items/new`}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Full Item Form
            </Link>
          </Button>
        </div>
      </div>

      {/* Responsive Split Workspace: Left Categories + Main Items */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Sidebar: Categories */}
        <aside className="space-y-3 lg:col-span-3">
          <Card>
            <CardContent className="space-y-3 p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Categories
                </h3>
                <Link
                  href={`/admin/businesses/${businessId}/menu/categories`}
                  className="text-[11px] font-medium text-primary hover:underline"
                >
                  Manage All
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setSelectedCategoryId('')}
                className={cn(
                  'flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors',
                  !selectedCategoryId
                    ? 'border-primary/40 bg-accent text-accent-foreground'
                    : 'border-border bg-background hover:bg-muted',
                )}
              >
                <span>All Categories</span>
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground tabular-nums">
                  {totalItemCountAllCategories}
                </span>
              </button>

              {categoriesQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                  <Skeleton className="h-9 w-full" />
                </div>
              ) : categories.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                  No categories yet. Click &ldquo;New Category&rdquo; to begin.
                </p>
              ) : (
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleCategoryDragEnd}
                >
                  <SortableContext
                    items={categories.map((c) => c.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-1">
                      {categories.map((cat, idx) => (
                        <SortableSidebarCategory
                          key={cat.id}
                          category={cat}
                          selected={selectedCategoryId === cat.id}
                          index={idx}
                          total={categories.length}
                          onSelect={() => setSelectedCategoryId(cat.id)}
                          onMove={(from, to) =>
                            void persistCategoryOrder(arrayMove(categories, from, to))
                          }
                          onEdit={() => {
                            setEditingCategory(cat);
                            setCategoryDialogOpen(true);
                          }}
                          onArchive={() => setArchiveCategoryTarget(cat)}
                        />
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
              )}
            </CardContent>
          </Card>
        </aside>

        {/* Main Content: Search, Filters, Bulk Toolbar, Items Grid/List */}
        <div className="space-y-4 lg:col-span-9">
          <Card>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{activeCategoryName}</h3>
                  <p className="text-xs text-muted-foreground">
                    {canReorderItems
                      ? 'Drag cards or click arrows to reorder items inside this category.'
                      : 'Select a single category with Manual Sort Order to drag-and-drop reorder items.'}
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/30 p-0.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                    className="h-7 px-2.5 text-xs"
                    aria-label="Grid view"
                    onClick={() => setViewMode('grid')}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    Grid
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                    className="h-7 px-2.5 text-xs"
                    aria-label="List view"
                    onClick={() => setViewMode('list')}
                  >
                    <List className="h-3.5 w-3.5" aria-hidden="true" />
                    List
                  </Button>
                </div>
              </div>

              <search>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                  <div className="relative sm:col-span-2 lg:col-span-2">
                    <label htmlFor={searchInputId} className="sr-only">
                      Search menu items
                    </label>
                    <Search
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <Input
                      id={searchInputId}
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Search dish, service, slug..."
                      className="pl-9 text-xs"
                    />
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

                  <div>
                    <label htmlFor={sortSelectId} className="sr-only">
                      Sort menu items
                    </label>
                    <Select
                      id={sortSelectId}
                      value={`${sortBy}:${sortOrder}`}
                      onChange={(e) => {
                        const [nextBy, nextOrder] = e.target.value.split(':') as [
                          'sortOrder' | 'name' | 'basePrice' | 'createdAt',
                          'asc' | 'desc',
                        ];
                        setSortBy(nextBy);
                        setSortOrder(nextOrder);
                      }}
                      className="text-xs"
                    >
                      <option value="sortOrder:asc">Manual Sort Order</option>
                      <option value="name:asc">Name (A-Z)</option>
                      <option value="basePrice:asc">Price (Low-High)</option>
                      <option value="basePrice:desc">Price (High-Low)</option>
                      <option value="createdAt:desc">Newest Added</option>
                    </Select>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <label htmlFor={featuredFilterId} className="text-muted-foreground">
                      Featured:
                    </label>
                    <Select
                      id={featuredFilterId}
                      value={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.value as 'ALL' | 'true' | 'false')}
                      className="h-8 w-36 text-xs"
                    >
                      <option value="ALL">All Items</option>
                      <option value="true">Featured Only</option>
                      <option value="false">Non-Featured</option>
                    </Select>
                  </div>

                  {items.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedIds.size === items.length) {
                          setSelectedIds(new Set());
                        } else {
                          setSelectedIds(new Set(items.map((i) => i.id)));
                        }
                      }}
                      className="font-medium text-primary hover:underline"
                    >
                      {selectedIds.size === items.length
                        ? 'Deselect All Visible'
                        : `Select All Visible (${items.length})`}
                    </button>
                  ) : null}
                </div>
              </search>
            </CardContent>
          </Card>

          {/* Bulk Operations Bar */}
          {selectedIds.size > 0 ? (
            <Card className="border-primary/40 bg-accent/30">
              <CardContent className="flex flex-wrap items-end gap-3 p-3.5">
                <div className="space-y-1">
                  <span className="text-xs font-semibold text-foreground">
                    {selectedIds.size} item{selectedIds.size === 1 ? '' : 's'} selected
                  </span>
                  <div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={() => setSelectedIds(new Set())}
                    >
                      Clear selection
                    </Button>
                  </div>
                </div>

                <div className="min-w-48 flex-1 space-y-1">
                  <label htmlFor={bulkActionId} className="text-xs font-medium">
                    Bulk Action
                  </label>
                  <Select
                    id={bulkActionId}
                    value={bulkAction}
                    onChange={(e) => setBulkAction(e.target.value as BulkItemAction)}
                    className="h-9 text-xs"
                  >
                    {BULK_ITEM_ACTIONS.map((action) => (
                      <option key={action} value={action}>
                        {BULK_ACTION_LABELS[action]}
                      </option>
                    ))}
                  </Select>
                </div>

                {bulkAction === 'MOVE_CATEGORY' ? (
                  <div className="min-w-44 space-y-1">
                    <label htmlFor={bulkTargetCatId} className="text-xs font-medium">
                      Target Category
                    </label>
                    <Select
                      id={bulkTargetCatId}
                      value={bulkTargetCategoryId || categories[0]?.id || ''}
                      onChange={(e) => setBulkTargetCategoryId(e.target.value)}
                      className="h-9 text-xs"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                ) : null}

                {needsAmount ? (
                  <div className="w-36 space-y-1">
                    <label htmlFor={bulkAmountId} className="text-xs font-medium">
                      {bulkAction.includes('PERCENT')
                        ? 'Percentage (%)'
                        : `Amount (${business.currency})`}
                    </label>
                    <Input
                      id={bulkAmountId}
                      type="text"
                      inputMode="decimal"
                      value={bulkAmount}
                      onChange={(e) => setBulkAmount(e.target.value)}
                      placeholder={bulkAction.includes('PERCENT') ? '10' : '25.00'}
                      className="h-9 text-xs tabular-nums"
                    />
                  </div>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  disabled={needsAmount && !bulkAmount.trim()}
                  onClick={() => setBulkConfirmOpen(true)}
                >
                  Apply Bulk Action
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {/* Items Listing */}
          {itemsQuery.isLoading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Skeleton className="h-72 w-full rounded-xl" />
              <Skeleton className="h-72 w-full rounded-xl" />
              <Skeleton className="h-72 w-full rounded-xl" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="No menu items match this view"
              description={
                categories.length === 0
                  ? 'Create a menu category first, then add dishes or services.'
                  : 'Try clearing search filters or add your first product to this category.'
              }
              action={
                categories.length === 0 ? (
                  <Button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setCategoryDialogOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Category
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => {
                      setEditingItem(null);
                      setDrawerOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add Product
                  </Button>
                )
              }
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleItemDragEnd}
            >
              <SortableContext
                items={items.map((i) => i.id)}
                strategy={viewMode === 'grid' ? rectSortingStrategy : verticalListSortingStrategy}
              >
                <div
                  className={
                    viewMode === 'grid' ? 'grid gap-4 sm:grid-cols-2 xl:grid-cols-3' : 'space-y-2.5'
                  }
                >
                  {items.map((item, idx) => (
                    <SortableMenuItemCard
                      key={item.id}
                      item={item}
                      businessId={businessId}
                      currency={business.currency}
                      viewMode={viewMode}
                      canReorder={canReorderItems}
                      index={idx}
                      total={items.length}
                      selected={selectedIds.has(item.id)}
                      onToggleSelect={() => toggleSelect(item.id)}
                      onMove={(from, to) => void persistItemOrder(arrayMove(items, from, to))}
                      onQuickEdit={() => {
                        setEditingItem(item);
                        setDrawerOpen(true);
                      }}
                      onSaveInlinePrice={async (nextPrice) => {
                        try {
                          await updateItemMutation.mutateAsync({
                            itemId: item.id,
                            payload: { basePrice: nextPrice },
                          });
                          toast.success(`Updated price for "${item.name}"`);
                        } catch (error) {
                          toast.error(
                            error instanceof Error ? error.message : 'Unable to update price',
                          );
                          throw error;
                        }
                      }}
                      onAvailabilityChange={(nextStatus) => {
                        void updateAvailabilityMutation
                          .mutateAsync({ itemId: item.id, availabilityStatus: nextStatus })
                          .then(() => toast.success(`Availability updated for "${item.name}"`))
                          .catch((err) =>
                            toast.error(
                              err instanceof Error ? err.message : 'Failed to update availability',
                            ),
                          );
                      }}
                      onToggleFeatured={() => {
                        void updateStatusMutation
                          .mutateAsync({
                            itemId: item.id,
                            payload: { isFeatured: !item.isFeatured },
                          })
                          .then(() =>
                            toast.success(
                              !item.isFeatured
                                ? `"${item.name}" marked featured`
                                : `"${item.name}" unfeatured`,
                            ),
                          )
                          .catch((err) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed'),
                          );
                      }}
                      onToggleActive={() => {
                        void updateStatusMutation
                          .mutateAsync({
                            itemId: item.id,
                            payload: { isActive: !item.isActive },
                          })
                          .then(() =>
                            toast.success(
                              !item.isActive
                                ? `"${item.name}" shown on menu`
                                : `"${item.name}" hidden`,
                            ),
                          )
                          .catch((err) =>
                            toast.error(err instanceof Error ? err.message : 'Update failed'),
                          );
                      }}
                      onDuplicate={() => {
                        void duplicateItemMutation
                          .mutateAsync(item.id)
                          .then((dup) => toast.success(`Duplicated as "${dup.name}"`))
                          .catch((err) =>
                            toast.error(
                              err instanceof Error ? err.message : 'Unable to duplicate item',
                            ),
                          );
                      }}
                      onArchive={() => setArchiveItemTarget(item)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      </div>

      {/* Category Dialogs */}
      <CategoryFormDialog
        open={categoryDialogOpen}
        onOpenChange={setCategoryDialogOpen}
        businessId={businessId}
        category={editingCategory}
      />

      <ArchiveCategoryDialog
        open={Boolean(archiveCategoryTarget)}
        onOpenChange={(next) => {
          if (!next) setArchiveCategoryTarget(null);
        }}
        businessId={businessId}
        category={archiveCategoryTarget}
        allCategories={categories}
      />

      {/* Right Quick Item Editor Drawer */}
      <SheetDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={editingItem ? `Edit "${editingItem.name}"` : 'Add New Product or Service'}
        description="Configure item details, pricing, variants, availability, and image."
      >
        {drawerOpen ? (
          <MenuItemEditor
            businessId={businessId}
            currency={business.currency}
            categories={categories}
            item={editingItem}
            defaultCategoryId={selectedCategoryId || categories[0]?.id}
            layout="drawer"
            onSaved={() => setDrawerOpen(false)}
            onCancel={() => setDrawerOpen(false)}
          />
        ) : null}
      </SheetDrawer>

      {/* Archive Item Confirmation */}
      <ConfirmDialog
        open={Boolean(archiveItemTarget)}
        onOpenChange={(next) => {
          if (!next) setArchiveItemTarget(null);
        }}
        title={archiveItemTarget ? `Archive "${archiveItemTarget.name}"?` : 'Archive item?'}
        description="Archived products are excluded from your customer menu and active catalog."
        confirmLabel="Archive Item"
        destructive
        isPending={archiveItemMutation.isPending}
        onConfirm={async () => {
          if (!archiveItemTarget) return;
          try {
            await archiveItemMutation.mutateAsync(archiveItemTarget.id);
            toast.success(`Archived "${archiveItemTarget.name}"`);
            setArchiveItemTarget(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Unable to archive item');
          }
        }}
      />

      {/* Bulk Update Confirmation */}
      <ConfirmDialog
        open={bulkConfirmOpen}
        onOpenChange={setBulkConfirmOpen}
        title={`Apply "${BULK_ACTION_LABELS[bulkAction]}" to ${selectedArray.length} item(s)?`}
        description="All selected products will be updated atomically inside a database transaction."
        confirmLabel={bulkUpdateMutation.isPending ? 'Applying...' : 'Confirm Bulk Update'}
        isPending={bulkUpdateMutation.isPending}
        onConfirm={handleBulkConfirm}
      />
    </div>
  );
}
