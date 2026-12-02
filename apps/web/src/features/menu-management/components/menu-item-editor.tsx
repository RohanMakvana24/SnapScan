'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ImageIcon,
  Layers,
  Loader2,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  DIETARY_TYPES,
  PRICING_TYPES,
  formatMoneyDisplay,
  parseDecimalToMinorUnits,
  slugifyMenuName,
  type AvailabilityStatus,
  type DietaryType,
  type MediaAssetDto,
  type MenuCategoryDto,
  type MenuItemDto,
  type PricingType,
} from '@snapscan/shared';
import { MediaUploadDropzone } from '@/components/shared/media-upload-dropzone';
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
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { adminBusinessesService } from '@/features/admin-businesses/services/admin-businesses.service';
import { toast } from '@/hooks/use-toast';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import { useCreateMenuItemMutation, useUpdateMenuItemMutation } from '../hooks/use-menu-management';
import type { SaveMenuItemPayload } from '../services/menu-management.service';

interface EditableVariantRow {
  localKey: string;
  name: string;
  price: string;
  compareAtPrice: string;
  unitLabel: string;
  availabilityStatus: AvailabilityStatus;
  isActive: boolean;
}

const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  AVAILABLE: 'Available',
  OUT_OF_STOCK: 'Out of Stock',
  TEMPORARILY_UNAVAILABLE: 'Temp. Unavailable',
};

function makeInitialVariants(item: MenuItemDto | null | undefined): EditableVariantRow[] {
  if (item && item.variants.length > 0) {
    return item.variants.map((v, idx) => ({
      localKey: v.id || `var-${idx}`,
      name: v.name,
      price: v.price,
      compareAtPrice: v.compareAtPrice ?? '',
      unitLabel: v.unitLabel ?? '',
      availabilityStatus: v.availabilityStatus,
      isActive: v.isActive,
    }));
  }
  return [
    {
      localKey: 'default-1',
      name: 'Regular',
      price: '0.00',
      compareAtPrice: '',
      unitLabel: '',
      availabilityStatus: 'AVAILABLE',
      isActive: true,
    },
    {
      localKey: 'default-2',
      name: 'Large',
      price: '0.00',
      compareAtPrice: '',
      unitLabel: '',
      availabilityStatus: 'AVAILABLE',
      isActive: true,
    },
  ];
}

function buildSnapshotSignature(state: {
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  dietaryType: DietaryType;
  pricingType: PricingType;
  basePrice: string;
  compareAtPrice: string;
  unitLabel: string;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  isActive: boolean;
  imageAssetId: string | null;
  variants: EditableVariantRow[];
}): string {
  return JSON.stringify({
    ...state,
    variants:
      state.pricingType === 'VARIANT_BASED'
        ? state.variants.map((v) => ({
            name: v.name,
            price: v.price,
            compareAtPrice: v.compareAtPrice,
            unitLabel: v.unitLabel,
            availabilityStatus: v.availabilityStatus,
            isActive: v.isActive,
          }))
        : [],
  });
}

export function MenuItemEditor({
  businessId,
  currency,
  categories,
  item,
  defaultCategoryId,
  layout = 'page',
  onSaved,
  onCancel,
}: {
  businessId: string;
  currency: string;
  categories: MenuCategoryDto[];
  item?: MenuItemDto | null;
  defaultCategoryId?: string | null;
  layout?: 'page' | 'drawer';
  onSaved?: (saved: MenuItemDto) => void;
  onCancel?: () => void;
}) {
  return (
    <MenuItemEditorInner
      key={`${item?.id ?? 'new'}-${item?.updatedAt ?? '0'}-${defaultCategoryId ?? ''}`}
      businessId={businessId}
      currency={currency}
      categories={categories}
      item={item ?? null}
      defaultCategoryId={defaultCategoryId ?? null}
      layout={layout}
      onSaved={onSaved}
      onCancel={onCancel}
    />
  );
}

function MenuItemEditorInner({
  businessId,
  currency,
  categories,
  item,
  defaultCategoryId,
  layout,
  onSaved,
  onCancel,
}: {
  businessId: string;
  currency: string;
  categories: MenuCategoryDto[];
  item: MenuItemDto | null;
  defaultCategoryId: string | null;
  layout: 'page' | 'drawer';
  onSaved?: (saved: MenuItemDto) => void;
  onCancel?: () => void;
}) {
  const isEditing = Boolean(item);
  const activeCategories = categories.filter((c) => !c.archivedAt);
  const initialCategoryId =
    item?.categoryId ??
    (defaultCategoryId && activeCategories.some((c) => c.id === defaultCategoryId)
      ? defaultCategoryId
      : (activeCategories[0]?.id ?? ''));

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [name, setName] = useState(item?.name ?? '');
  const [slug, setSlug] = useState(item?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [description, setDescription] = useState(item?.description ?? '');
  const [dietaryType, setDietaryType] = useState<DietaryType>(item?.dietaryType ?? 'VEG');
  const [pricingType, setPricingType] = useState<PricingType>(item?.pricingType ?? 'FIXED');
  const [basePrice, setBasePrice] = useState(item?.basePrice ?? '0.00');
  const [compareAtPrice, setCompareAtPrice] = useState(item?.compareAtPrice ?? '');
  const [unitLabel, setUnitLabel] = useState(item?.unitLabel ?? '');
  const [availabilityStatus, setAvailabilityStatus] = useState<AvailabilityStatus>(
    item?.availabilityStatus ?? 'AVAILABLE',
  );
  const [isFeatured, setIsFeatured] = useState(item?.isFeatured ?? false);
  const [isActive, setIsActive] = useState(item?.isActive ?? true);
  const [imageAsset, setImageAsset] = useState<MediaAssetDto | null>(item?.imageAsset ?? null);
  const [variants, setVariants] = useState<EditableVariantRow[]>(() => makeInitialVariants(item));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [discardPromptOpen, setDiscardPromptOpen] = useState(false);

  const initialSignature = useMemo(
    () =>
      buildSnapshotSignature({
        categoryId: initialCategoryId,
        name: item?.name ?? '',
        slug: item?.slug ?? '',
        description: item?.description ?? '',
        dietaryType: item?.dietaryType ?? 'VEG',
        pricingType: item?.pricingType ?? 'FIXED',
        basePrice: item?.basePrice ?? '0.00',
        compareAtPrice: item?.compareAtPrice ?? '',
        unitLabel: item?.unitLabel ?? '',
        availabilityStatus: item?.availabilityStatus ?? 'AVAILABLE',
        isFeatured: item?.isFeatured ?? false,
        isActive: item?.isActive ?? true,
        imageAssetId: item?.imageAsset?.id ?? null,
        variants: makeInitialVariants(item),
      }),
    [initialCategoryId, item],
  );

  const currentSignature = buildSnapshotSignature({
    categoryId,
    name,
    slug,
    description,
    dietaryType,
    pricingType,
    basePrice,
    compareAtPrice,
    unitLabel,
    availabilityStatus,
    isFeatured,
    isActive,
    imageAssetId: imageAsset?.id ?? null,
    variants,
  });

  const isDirty = currentSignature !== initialSignature;

  useEffect(() => {
    if (!isDirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const createMutation = useCreateMenuItemMutation(businessId);
  const updateMutation = useUpdateMenuItemMutation(businessId);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const categoryIdField = useId();
  const nameField = useId();
  const slugField = useId();
  const descField = useId();
  const dietaryField = useId();
  const availabilityField = useId();
  const pricingTypeField = useId();
  const basePriceField = useId();
  const compareAtField = useId();
  const unitLabelField = useId();
  const featuredField = useId();
  const activeField = useId();

  const derivedMinVariantPrice = useMemo(() => {
    if (pricingType !== 'VARIANT_BASED' || variants.length === 0) return basePrice || '0.00';
    const pool = variants.some((v) => v.isActive) ? variants.filter((v) => v.isActive) : variants;
    let bestMinor = Infinity;
    let bestStr = pool[0]?.price || '0.00';
    for (const v of pool) {
      try {
        const minor = parseDecimalToMinorUnits(v.price.trim() || '0');
        if (minor < bestMinor) {
          bestMinor = minor;
          bestStr = v.price.trim() || '0.00';
        }
      } catch {
        // Ignore partial invalid user input while typing
      }
    }
    return bestStr;
  }, [basePrice, pricingType, variants]);

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugifyMenuName(value));
    }
  };

  const addVariantRow = () => {
    setVariants((prev) => [
      ...prev,
      {
        localKey: `new-${Date.now()}-${prev.length}`,
        name: '',
        price: '0.00',
        compareAtPrice: '',
        unitLabel: '',
        availabilityStatus: 'AVAILABLE',
        isActive: true,
      },
    ]);
  };

  const updateVariantField = <K extends keyof EditableVariantRow>(
    idx: number,
    key: K,
    value: EditableVariantRow[K],
  ) => {
    setVariants((prev) =>
      prev.map((row, rowIdx) => (rowIdx === idx ? { ...row, [key]: value } : row)),
    );
  };

  const moveVariantRow = (from: number, to: number) => {
    if (to < 0 || to >= variants.length) return;
    setVariants((prev) => {
      const next = [...prev];
      const [picked] = next.splice(from, 1);
      if (picked) {
        next.splice(to, 0, picked);
      }
      return next;
    });
  };

  const removeVariantRow = (idx: number) => {
    setVariants((prev) => prev.filter((_, rowIdx) => rowIdx !== idx));
  };

  const validateAndBuildPayload = (): SaveMenuItemPayload | null => {
    if (!categoryId) {
      setErrorMessage('Select a category for this product.');
      return null;
    }
    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setErrorMessage('Product name must be at least 2 characters.');
      return null;
    }

    if (pricingType === 'FIXED') {
      const cleanBase = basePrice.trim();
      const cleanCompare = compareAtPrice.trim();
      if (
        !/^\d+(?:\.\d{1,2})?$/.test(cleanBase) ||
        (cleanCompare && !/^\d+(?:\.\d{1,2})?$/.test(cleanCompare))
      ) {
        setErrorMessage('Enter valid numeric prices with up to 2 decimal places (e.g. 149.00).');
        return null;
      }
      const baseMinor = parseDecimalToMinorUnits(cleanBase);
      if (cleanCompare) {
        const compareMinor = parseDecimalToMinorUnits(cleanCompare);
        if (compareMinor < baseMinor) {
          setErrorMessage('Compare-at price must be greater than or equal to the base price.');
          return null;
        }
      }

      return {
        categoryId,
        name: cleanName,
        slug: slug.trim() || undefined,
        description: description.trim() || null,
        basePrice: basePrice.trim(),
        compareAtPrice: compareAtPrice.trim() || null,
        imageAssetId: imageAsset?.id ?? null,
        dietaryType,
        pricingType: 'FIXED',
        unitLabel: unitLabel.trim() || null,
        availabilityStatus,
        isFeatured,
        isActive,
        variants: [],
      };
    }

    // VARIANT_BASED validation
    if (variants.length === 0) {
      setErrorMessage('Add at least one price variant when using Variant-based pricing.');
      return null;
    }

    if (isActive && !variants.some((v) => v.isActive)) {
      setErrorMessage('An active product with variants must keep at least one active variant.');
      return null;
    }

    const cleanVariants: NonNullable<SaveMenuItemPayload['variants']> = [];
    for (let i = 0; i < variants.length; i += 1) {
      const v = variants[i]!;
      if (!v.name.trim()) {
        setErrorMessage(`Variant #${i + 1} needs a name (e.g. Small, Regular, Large).`);
        return null;
      }
      const cleanVarPrice = v.price.trim();
      const cleanVarCompare = v.compareAtPrice.trim();
      if (
        !/^\d+(?:\.\d{1,2})?$/.test(cleanVarPrice) ||
        (cleanVarCompare && !/^\d+(?:\.\d{1,2})?$/.test(cleanVarCompare))
      ) {
        setErrorMessage(`Variant "${v.name.trim()}" has an invalid price format.`);
        return null;
      }
      const priceMinor = parseDecimalToMinorUnits(cleanVarPrice);
      if (cleanVarCompare) {
        const compMinor = parseDecimalToMinorUnits(cleanVarCompare);
        if (compMinor < priceMinor) {
          setErrorMessage(`Compare-at price for "${v.name.trim()}" must be >= variant price.`);
          return null;
        }
      }

      cleanVariants.push({
        name: v.name.trim(),
        price: v.price.trim(),
        compareAtPrice: v.compareAtPrice.trim() || null,
        unitLabel: v.unitLabel.trim() || null,
        availabilityStatus: v.availabilityStatus,
        sortOrder: i,
        isActive: v.isActive,
      });
    }

    return {
      categoryId,
      name: cleanName,
      slug: slug.trim() || undefined,
      description: description.trim() || null,
      basePrice: derivedMinVariantPrice,
      compareAtPrice: null,
      imageAssetId: imageAsset?.id ?? null,
      dietaryType,
      pricingType: 'VARIANT_BASED',
      unitLabel: unitLabel.trim() || null,
      availabilityStatus,
      isFeatured,
      isActive,
      variants: cleanVariants,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const payload = validateAndBuildPayload();
    if (!payload) return;

    try {
      const saved = isEditing
        ? await updateMutation.mutateAsync({ itemId: item!.id, payload })
        : await createMutation.mutateAsync(payload);
      toast.success(isEditing ? `Saved "${saved.name}"` : `Added "${saved.name}" to menu`);
      onSaved?.(saved);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to save menu item';
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  const selectedCategoryName =
    activeCategories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized';
  const previewImageUrl = resolveMediaAssetUrl(imageAsset?.url);

  const previewCard = (
    <Card className={layout === 'page' ? 'lg:sticky lg:top-6' : ''}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm font-semibold">Live Customer Card Preview</CardTitle>
        <CardDescription className="text-xs">
          Approximate layout shown inside digital menu lists
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <div className="relative flex h-40 w-full items-center justify-center bg-muted">
            {previewImageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewImageUrl}
                alt={name || 'Product preview'}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-1 text-muted-foreground">
                <ImageIcon className="h-6 w-6" aria-hidden="true" />
                <span className="text-[11px]">No product image</span>
              </div>
            )}
            <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
              {isFeatured ? <FeaturedBadge /> : null}
              {!isActive ? (
                <Badge variant="neutral" className="bg-background/90 text-[10px]">
                  Hidden
                </Badge>
              ) : null}
            </div>
          </div>

          <div className="space-y-2 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {selectedCategoryName}
                </p>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <DietaryIndicator dietaryType={dietaryType} />
                  <h3 className="truncate text-sm font-semibold text-foreground">
                    {name.trim() || 'Untitled Product'}
                  </h3>
                </div>
              </div>
              <AvailabilityBadge status={availabilityStatus} />
            </div>

            {description.trim() ? (
              <p className="line-clamp-2 text-xs text-muted-foreground">{description.trim()}</p>
            ) : null}

            <div className="flex flex-wrap items-baseline gap-2 pt-1">
              <span className="text-sm font-bold text-foreground tabular-nums">
                {pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                {formatMoneyDisplay(
                  pricingType === 'VARIANT_BASED' ? derivedMinVariantPrice : basePrice || '0.00',
                  currency,
                )}
              </span>
              {pricingType === 'FIXED' && compareAtPrice.trim() ? (
                <span className="text-xs text-muted-foreground line-through tabular-nums">
                  {formatMoneyDisplay(compareAtPrice.trim(), currency)}
                </span>
              ) : null}
              {unitLabel.trim() ? (
                <span className="text-[11px] text-muted-foreground">/ {unitLabel.trim()}</span>
              ) : null}
            </div>

            {pricingType === 'VARIANT_BASED' && variants.length > 0 ? (
              <div className="flex flex-wrap gap-1 pt-1">
                {variants.map((v) => (
                  <span
                    key={v.localKey}
                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px]"
                  >
                    <span>{v.name || 'Option'}</span>
                    <span className="font-medium tabular-nums">
                      {formatMoneyDisplay(v.price || '0', currency)}
                    </span>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={layout === 'page' ? 'grid gap-6 lg:grid-cols-3' : 'space-y-5'}
    >
      <div className={layout === 'page' ? 'space-y-5 lg:col-span-2' : 'space-y-5'}>
        {errorMessage ? (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        ) : null}

        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Basic Information</CardTitle>
            <CardDescription>
              Title, category assignment, dietary classification, and customer description.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor={nameField} className="text-sm font-medium">
                  Product / Service Name <span className="text-destructive">*</span>
                </label>
                <Input
                  id={nameField}
                  value={name}
                  onChange={(e) => handleNameChange(e.target.value)}
                  placeholder="e.g. Classic Cold Coffee"
                  maxLength={120}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={categoryIdField} className="text-sm font-medium">
                  Category <span className="text-destructive">*</span>
                </label>
                <Select
                  id={categoryIdField}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                >
                  {activeCategories.length === 0 ? (
                    <option value="">Create a category first</option>
                  ) : (
                    activeCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))
                  )}
                </Select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor={slugField} className="text-sm font-medium">
                  URL Slug
                </label>
                <Input
                  id={slugField}
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(e.target.value);
                  }}
                  placeholder="classic-cold-coffee"
                  className="font-mono text-xs"
                  maxLength={130}
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor={dietaryField} className="text-sm font-medium">
                  Dietary Classification
                </label>
                <Select
                  id={dietaryField}
                  value={dietaryType}
                  onChange={(e) => setDietaryType(e.target.value as DietaryType)}
                >
                  {DIETARY_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {DIETARY_META[type].label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor={descField} className="text-sm font-medium">
                  Description
                </label>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {description.length}/1000
                </span>
              </div>
              <Textarea
                id={descField}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Highlight key ingredients, taste notes, portion size, or service duration..."
                rows={3}
                maxLength={1000}
              />
            </div>
          </CardContent>
        </Card>

        {/* Product Image */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Product Image</CardTitle>
            <CardDescription>
              Automatically cropped & compressed into crisp WebP for fast mobile scanning.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MediaUploadDropzone
              label="Product / Service Thumbnail"
              hint="Square images look best (1200x1200 WebP, max 5 MB)."
              aspectLabel="1:1 Square"
              currentAsset={imageAsset}
              onUpload={async (file, onProgress) => {
                const uploaded = await adminBusinessesService.uploadMedia({
                  file,
                  purpose: 'MENU_ITEM_IMAGE',
                  businessId,
                  onProgress,
                });
                setImageAsset(uploaded);
                return uploaded;
              }}
              onRemove={() => setImageAsset(null)}
              disabled={isPending}
            />
          </CardContent>
        </Card>

        {/* Pricing & Variants */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pricing &amp; Variants</CardTitle>
            <CardDescription>
              Use Fixed Pricing for single-rate items, or Variant Pricing for sizes, portions, or
              service tiers.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor={pricingTypeField} className="text-sm font-medium">
                Pricing Mode
              </label>
              <Select
                id={pricingTypeField}
                value={pricingType}
                onChange={(e) => setPricingType(e.target.value as PricingType)}
              >
                {PRICING_TYPES.map((mode) => (
                  <option key={mode} value={mode}>
                    {mode === 'FIXED' ? 'Fixed Single Price' : 'Multiple Variants / Sizes'}
                  </option>
                ))}
              </Select>
            </div>

            {pricingType === 'FIXED' ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <label htmlFor={basePriceField} className="text-sm font-medium">
                    Selling Price ({currency}) <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id={basePriceField}
                    type="text"
                    inputMode="decimal"
                    value={basePrice}
                    onChange={(e) => setBasePrice(e.target.value)}
                    placeholder="180.00"
                    className="tabular-nums"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor={compareAtField} className="text-sm font-medium">
                    Compare-at Price ({currency})
                  </label>
                  <Input
                    id={compareAtField}
                    type="text"
                    inputMode="decimal"
                    value={compareAtPrice}
                    onChange={(e) => setCompareAtPrice(e.target.value)}
                    placeholder="220.00"
                    className="tabular-nums"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor={unitLabelField} className="text-sm font-medium">
                    Unit / Serving Label
                  </label>
                  <Input
                    id={unitLabelField}
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="e.g. 250 ml / 45 mins"
                    maxLength={40}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-muted/30 p-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>
                      Base listing price auto-calculates from the lowest active variant:{' '}
                      <strong className="font-semibold text-foreground tabular-nums">
                        {formatMoneyDisplay(derivedMinVariantPrice, currency)}
                      </strong>
                    </span>
                  </div>
                  <Button type="button" size="sm" variant="outline" onClick={addVariantRow}>
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Variant
                  </Button>
                </div>

                <div className="space-y-3">
                  {variants.map((variant, idx) => (
                    <div
                      key={variant.localKey}
                      className="space-y-3 rounded-xl border border-border bg-background p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Variant #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            aria-label={`Move variant ${idx + 1} up`}
                            disabled={idx === 0}
                            onClick={() => moveVariantRow(idx, idx - 1)}
                          >
                            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            aria-label={`Move variant ${idx + 1} down`}
                            disabled={idx === variants.length - 1}
                            onClick={() => moveVariantRow(idx, idx + 1)}
                          >
                            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            aria-label={`Remove variant ${variant.name || idx + 1}`}
                            disabled={variants.length <= 1}
                            onClick={() => removeVariantRow(idx)}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-1">
                          <label
                            htmlFor={`${variant.localKey}-name`}
                            className="text-xs font-medium"
                          >
                            Option Name *
                          </label>
                          <Input
                            id={`${variant.localKey}-name`}
                            value={variant.name}
                            onChange={(e) => updateVariantField(idx, 'name', e.target.value)}
                            placeholder="Regular / Large"
                            maxLength={80}
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`${variant.localKey}-price`}
                            className="text-xs font-medium"
                          >
                            Price ({currency}) *
                          </label>
                          <Input
                            id={`${variant.localKey}-price`}
                            type="text"
                            inputMode="decimal"
                            value={variant.price}
                            onChange={(e) => updateVariantField(idx, 'price', e.target.value)}
                            placeholder="140.00"
                            className="tabular-nums"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`${variant.localKey}-compare`}
                            className="text-xs font-medium"
                          >
                            Compare-at ({currency})
                          </label>
                          <Input
                            id={`${variant.localKey}-compare`}
                            type="text"
                            inputMode="decimal"
                            value={variant.compareAtPrice}
                            onChange={(e) =>
                              updateVariantField(idx, 'compareAtPrice', e.target.value)
                            }
                            placeholder="Optional"
                            className="tabular-nums"
                          />
                        </div>
                        <div className="space-y-1">
                          <label
                            htmlFor={`${variant.localKey}-unit`}
                            className="text-xs font-medium"
                          >
                            Unit Label
                          </label>
                          <Input
                            id={`${variant.localKey}-unit`}
                            value={variant.unitLabel}
                            onChange={(e) => updateVariantField(idx, 'unitLabel', e.target.value)}
                            placeholder="e.g. 300 ml"
                            maxLength={40}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <label
                            htmlFor={`${variant.localKey}-avail`}
                            className="text-xs font-medium text-muted-foreground"
                          >
                            Availability:
                          </label>
                          <Select
                            id={`${variant.localKey}-avail`}
                            value={variant.availabilityStatus}
                            onChange={(e) =>
                              updateVariantField(
                                idx,
                                'availabilityStatus',
                                e.target.value as AvailabilityStatus,
                              )
                            }
                            className="h-8 w-36 text-xs"
                          >
                            {AVAILABILITY_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {AVAILABILITY_LABELS[status]}
                              </option>
                            ))}
                          </Select>
                        </div>

                        <div className="flex items-center gap-2">
                          <Switch
                            id={`${variant.localKey}-active`}
                            checked={variant.isActive}
                            onCheckedChange={(checked) =>
                              updateVariantField(idx, 'isActive', checked)
                            }
                          />
                          <label
                            htmlFor={`${variant.localKey}-active`}
                            className="text-xs font-medium"
                          >
                            Active option
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Availability & Visibility */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Availability &amp; Highlights</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor={availabilityField} className="text-sm font-medium">
                Availability Status
              </label>
              <Select
                id={availabilityField}
                value={availabilityStatus}
                onChange={(e) => setAvailabilityStatus(e.target.value as AvailabilityStatus)}
              >
                {AVAILABILITY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {AVAILABILITY_LABELS[status]}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
              <div>
                <label
                  htmlFor={featuredField}
                  className="flex items-center gap-1.5 text-sm font-medium"
                >
                  <Star className="h-4 w-4 text-amber-500" aria-hidden="true" />
                  Featured Item
                </label>
                <p className="text-xs text-muted-foreground">
                  Highlight as a chef&apos;s special or top service on the customer menu.
                </p>
              </div>
              <Switch id={featuredField} checked={isFeatured} onCheckedChange={setIsFeatured} />
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
              <div>
                <label htmlFor={activeField} className="text-sm font-medium">
                  Show on Customer Menu
                </label>
                <p className="text-xs text-muted-foreground">
                  Disable to temporarily hide this product without archiving it.
                </p>
              </div>
              <Switch id={activeField} checked={isActive} onCheckedChange={setIsActive} />
            </div>
          </CardContent>
        </Card>

        {layout === 'drawer' ? previewCard : null}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          {onCancel ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                if (isDirty) {
                  setDiscardPromptOpen(true);
                } else {
                  onCancel();
                }
              }}
            >
              Cancel
            </Button>
          ) : null}

          <Button type="submit" disabled={isPending || activeCategories.length === 0}>
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-4 w-4" aria-hidden="true" />
            )}
            {isEditing ? 'Save Product Changes' : 'Create Product'}
          </Button>
        </div>
      </div>

      {layout === 'page' ? <div>{previewCard}</div> : null}

      <ConfirmDialog
        open={discardPromptOpen}
        onOpenChange={setDiscardPromptOpen}
        title="Discard unsaved changes?"
        description="You have edited product details that haven't been saved yet. Discard these changes?"
        confirmLabel="Discard Changes"
        destructive
        onConfirm={() => {
          setDiscardPromptOpen(false);
          onCancel?.();
        }}
      />
    </form>
  );
}
