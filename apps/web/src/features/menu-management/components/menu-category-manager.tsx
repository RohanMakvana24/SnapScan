'use client';

import { useId, useState } from 'react';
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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Edit3,
  FolderOpen,
  GripVertical,
  ImageIcon,
  Loader2,
  Plus,
} from 'lucide-react';
import { slugifyMenuName, type MediaAssetDto, type MenuCategoryDto } from '@snapscan/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { MediaUploadDropzone } from '@/components/shared/media-upload-dropzone';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { adminBusinessesService } from '@/features/admin-businesses/services/admin-businesses.service';
import { toast } from '@/hooks/use-toast';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import {
  useAdminMenuCategoriesQuery,
  useArchiveMenuCategoryMutation,
  useCreateMenuCategoryMutation,
  useReorderMenuCategoriesMutation,
  useUpdateMenuCategoryMutation,
} from '../hooks/use-menu-management';

export function CategoryFormDialog({
  open,
  onOpenChange,
  businessId,
  category,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
  category: MenuCategoryDto | null;
  onSaved?: (saved: MenuCategoryDto) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto overscroll-contain">
        {open ? (
          <CategoryFormInner
            key={`${category?.id ?? 'new'}-${category?.updatedAt ?? '0'}`}
            businessId={businessId}
            category={category}
            onClose={() => onOpenChange(false)}
            onSaved={onSaved}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function CategoryFormInner({
  businessId,
  category,
  onClose,
  onSaved,
}: {
  businessId: string;
  category: MenuCategoryDto | null;
  onClose: () => void;
  onSaved?: (saved: MenuCategoryDto) => void;
}) {
  const isEditing = Boolean(category);
  const nameId = useId();
  const slugId = useId();
  const descId = useId();
  const activeId = useId();

  const [name, setName] = useState(category?.name ?? '');
  const [slug, setSlug] = useState(category?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(isEditing);
  const [description, setDescription] = useState(category?.description ?? '');
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [imageAsset, setImageAsset] = useState<MediaAssetDto | null>(category?.imageAsset ?? null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const createMutation = useCreateMenuCategoryMutation(businessId);
  const updateMutation = useUpdateMenuCategoryMutation(businessId);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleNameChange = (value: string) => {
    setName(value);
    if (!slugTouched) {
      setSlug(slugifyMenuName(value));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMessage('Category name must be at least 2 characters.');
      return;
    }

    try {
      const saved = isEditing
        ? await updateMutation.mutateAsync({
            categoryId: category!.id,
            payload: {
              name: trimmedName,
              slug: slug.trim() || undefined,
              description: description.trim() || null,
              imageAssetId: imageAsset?.id ?? null,
              isActive,
            },
          })
        : await createMutation.mutateAsync({
            name: trimmedName,
            slug: slug.trim() || undefined,
            description: description.trim() || null,
            imageAssetId: imageAsset?.id ?? null,
            isActive,
          });
      toast.success(
        isEditing ? `Category "${saved.name}" updated` : `Category "${saved.name}" created`,
      );
      onSaved?.(saved);
      onClose();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to save category';
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{isEditing ? 'Edit Menu Category' : 'Add Menu Category'}</DialogTitle>
        <DialogDescription>
          Organize dishes, beverages, or service groups shown on your menu.
        </DialogDescription>
      </DialogHeader>

      {errorMessage ? (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </div>
      ) : null}

      <div className="space-y-1.5">
        <label htmlFor={nameId} className="text-sm font-medium">
          Category Name <span className="text-destructive">*</span>
        </label>
        <Input
          id={nameId}
          value={name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="e.g. Signature Cold Brews"
          maxLength={80}
          required
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={slugId} className="text-sm font-medium">
          URL Slug
        </label>
        <Input
          id={slugId}
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          placeholder="signature-cold-brews"
          className="font-mono text-xs"
          maxLength={90}
        />
        <p className="text-[11px] text-muted-foreground">
          Used for clean anchor links on the customer menu. Leave blank to auto-generate.
        </p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={descId} className="text-sm font-medium">
          Description
        </label>
        <Textarea
          id={descId}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Optional short note displayed under the category heading..."
          maxLength={400}
          rows={2}
        />
      </div>

      <MediaUploadDropzone
        label="Category Cover Image (Optional)"
        hint="Optimized automatically to WebP (up to 1200x900px, max 5 MB)."
        aspectLabel="4:3 Cover"
        currentAsset={imageAsset}
        onUpload={async (file, onProgress) => {
          const uploaded = await adminBusinessesService.uploadMedia({
            file,
            purpose: 'MENU_CATEGORY_IMAGE',
            businessId,
            onProgress,
          });
          setImageAsset(uploaded);
          return uploaded;
        }}
        onRemove={() => setImageAsset(null)}
        disabled={isPending}
      />

      <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
        <div>
          <label htmlFor={activeId} className="text-sm font-medium">
            Visible on Menu
          </label>
          <p className="text-xs text-muted-foreground">
            Hidden categories stay saved in admin without appearing publicly.
          </p>
        </div>
        <Switch id={activeId} checked={isActive} onCheckedChange={setIsActive} />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {isEditing ? 'Save Changes' : 'Create Category'}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function ArchiveCategoryDialog({
  open,
  onOpenChange,
  businessId,
  category,
  allCategories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
  category: MenuCategoryDto | null;
  allCategories: MenuCategoryDto[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overscroll-contain">
        {open && category ? (
          <ArchiveCategoryInner
            key={category.id}
            businessId={businessId}
            category={category}
            allCategories={allCategories}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ArchiveCategoryInner({
  businessId,
  category,
  allCategories,
  onClose,
}: {
  businessId: string;
  category: MenuCategoryDto;
  allCategories: MenuCategoryDto[];
  onClose: () => void;
}) {
  const selectId = useId();
  const targetOptions = allCategories.filter((c) => c.id !== category.id && !c.archivedAt);
  const [targetId, setTargetId] = useState(targetOptions[0]?.id ?? '');
  const archiveMutation = useArchiveMenuCategoryMutation(businessId);
  const needsMove = category.itemCount > 0;

  const handleConfirm = async () => {
    try {
      await archiveMutation.mutateAsync({
        categoryId: category.id,
        moveItemsToCategoryId: needsMove ? targetId : undefined,
      });
      toast.success(`Category "${category.name}" archived`);
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to archive category');
    }
  };

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>Archive &ldquo;{category.name}&rdquo;?</DialogTitle>
        <DialogDescription>
          Archived categories are hidden from your menu builder and customer view while keeping
          audit records intact.
        </DialogDescription>
      </DialogHeader>

      {needsMove ? (
        <div className="space-y-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-sm">
          <p className="font-medium text-foreground">
            This category currently has {category.itemCount} active item
            {category.itemCount === 1 ? '' : 's'}.
          </p>
          {targetOptions.length > 0 ? (
            <div className="space-y-1.5">
              <label htmlFor={selectId} className="block text-xs font-medium text-foreground">
                Move existing items to another category before archiving:
              </label>
              <Select id={selectId} value={targetId} onChange={(e) => setTargetId(e.target.value)}>
                {targetOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name} ({opt.itemCount} items)
                  </option>
                ))}
              </Select>
            </div>
          ) : (
            <p className="text-xs text-destructive">
              Create another active category first so existing items can be moved safely.
            </p>
          )}
        </div>
      ) : null}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={archiveMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="destructive"
          disabled={archiveMutation.isPending || (needsMove && !targetId)}
          onClick={() => void handleConfirm()}
        >
          {archiveMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Archive className="h-4 w-4" aria-hidden="true" />
          )}
          Archive Category
        </Button>
      </DialogFooter>
    </div>
  );
}

function SortableCategoryRow({
  category,
  index,
  total,
  disabledReorder,
  onMove,
  onEdit,
  onToggleActive,
  onArchive,
}: {
  category: MenuCategoryDto;
  index: number;
  total: number;
  disabledReorder: boolean;
  onMove: (from: number, to: number) => void;
  onEdit: (cat: MenuCategoryDto) => void;
  onToggleActive: (cat: MenuCategoryDto) => void;
  onArchive: (cat: MenuCategoryDto) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: category.id,
    disabled: disabledReorder || Boolean(category.archivedAt),
  });

  const imageUrl = resolveMediaAssetUrl(category.imageAsset?.url);

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 transition-shadow',
        isDragging ? 'z-20 shadow-md ring-2 ring-primary/40' : '',
        category.archivedAt ? 'opacity-65' : '',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {!category.archivedAt ? (
          <button
            type="button"
            aria-label={`Drag to reorder ${category.name}`}
            disabled={disabledReorder}
            className="cursor-grab rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:opacity-40"
            {...attributes}
            {...listeners}
          >
            <GripVertical className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : null}

        <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt={category.name} className="h-full w-full object-cover" />
          ) : (
            <ImageIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold text-foreground">{category.name}</span>
            <Badge variant="neutral" className="font-mono text-[10px]">
              /{category.slug}
            </Badge>
            <Badge variant="default" className="text-[11px] tabular-nums">
              {category.itemCount} item{category.itemCount === 1 ? '' : 's'}
            </Badge>
            {category.archivedAt ? (
              <Badge variant="error" className="text-[10px]">
                Archived
              </Badge>
            ) : !category.isActive ? (
              <Badge variant="neutral" className="text-[10px] text-muted-foreground">
                Hidden
              </Badge>
            ) : null}
          </div>
          {category.description ? (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{category.description}</p>
          ) : null}
        </div>
      </div>

      {!category.archivedAt ? (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label={`Move ${category.name} up`}
              disabled={disabledReorder || index === 0}
              onClick={() => onMove(index, index - 1)}
            >
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              aria-label={`Move ${category.name} down`}
              disabled={disabledReorder || index === total - 1}
              onClick={() => onMove(index, index + 1)}
            >
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          <div className="flex items-center gap-1.5 px-1">
            <Switch
              aria-label={`Toggle visibility for ${category.name}`}
              checked={category.isActive}
              onCheckedChange={() => onToggleActive(category)}
            />
          </div>

          <Button type="button" size="sm" variant="outline" onClick={() => onEdit(category)}>
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </Button>

          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
            aria-label={`Archive ${category.name}`}
            onClick={() => onArchive(category)}
          >
            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function MenuCategoryManager({ businessId }: { businessId: string }) {
  const [includeArchived, setIncludeArchived] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<MenuCategoryDto | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<MenuCategoryDto | null>(null);
  const includeArchivedId = useId();

  const categoriesQuery = useAdminMenuCategoriesQuery(businessId, includeArchived);
  const updateMutation = useUpdateMenuCategoryMutation(businessId);
  const reorderMutation = useReorderMenuCategoriesMutation(businessId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const categories = categoriesQuery.data ?? [];
  const activeCategories = categories.filter((c) => !c.archivedAt);

  const persistOrder = async (nextOrdered: MenuCategoryDto[]) => {
    try {
      await reorderMutation.mutateAsync(nextOrdered.map((c) => c.id));
      toast.success('Category display order updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reorder categories');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = activeCategories.findIndex((c) => c.id === active.id);
    const newIndex = activeCategories.findIndex((c) => c.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(activeCategories, oldIndex, newIndex);
    void persistOrder(reordered);
  };

  const handleMove = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= activeCategories.length) return;
    const reordered = arrayMove(activeCategories, fromIndex, toIndex);
    void persistOrder(reordered);
  };

  const handleToggleActive = async (category: MenuCategoryDto) => {
    try {
      await updateMutation.mutateAsync({
        categoryId: category.id,
        payload: { isActive: !category.isActive },
      });
      toast.success(
        !category.isActive ? `"${category.name}" is now visible` : `"${category.name}" hidden`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update visibility');
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Menu Categories</CardTitle>
            <CardDescription>
              Drag handles or use the arrow buttons to set the exact order shown on your menu.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-border px-3 py-1.5">
              <Switch
                id={includeArchivedId}
                checked={includeArchived}
                onCheckedChange={setIncludeArchived}
              />
              <label
                htmlFor={includeArchivedId}
                className="text-xs font-medium text-muted-foreground"
              >
                Show Archived
              </label>
            </div>
            <Button
              type="button"
              onClick={() => {
                setEditingCategory(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Category
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {categoriesQuery.isLoading ? (
            <div className="space-y-2.5">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : categories.length === 0 ? (
            <EmptyState
              icon={<FolderOpen className="h-6 w-6" />}
              title="No menu categories yet"
              description="Create your first category such as Coffee, Starters, Hair Care, or Desserts."
              action={
                <Button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create First Category
                </Button>
              }
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={activeCategories.map((c) => c.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2.5">
                  {activeCategories.map((cat, idx) => (
                    <SortableCategoryRow
                      key={cat.id}
                      category={cat}
                      index={idx}
                      total={activeCategories.length}
                      disabledReorder={reorderMutation.isPending}
                      onMove={handleMove}
                      onEdit={(c) => {
                        setEditingCategory(c);
                        setFormOpen(true);
                      }}
                      onToggleActive={(c) => void handleToggleActive(c)}
                      onArchive={(c) => setArchiveTarget(c)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {includeArchived && categories.some((c) => Boolean(c.archivedAt)) ? (
            <div className="space-y-2 pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Archived Categories
              </p>
              {categories
                .filter((c) => Boolean(c.archivedAt))
                .map((cat, idx) => (
                  <SortableCategoryRow
                    key={cat.id}
                    category={cat}
                    index={idx}
                    total={1}
                    disabledReorder
                    onMove={() => undefined}
                    onEdit={() => undefined}
                    onToggleActive={() => undefined}
                    onArchive={() => undefined}
                  />
                ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <CategoryFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        businessId={businessId}
        category={editingCategory}
      />

      <ArchiveCategoryDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(next) => {
          if (!next) setArchiveTarget(null);
        }}
        businessId={businessId}
        category={archiveTarget}
        allCategories={activeCategories}
      />
    </div>
  );
}
