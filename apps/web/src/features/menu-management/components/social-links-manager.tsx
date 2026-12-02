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
  ArrowDown,
  ArrowUp,
  Edit3,
  ExternalLink,
  GripVertical,
  Loader2,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import {
  SOCIAL_PLATFORMS,
  type AdminBusinessDetailDto,
  type SocialLinkDto,
  type SocialPlatform,
} from '@snapscan/shared';
import { EmptyState } from '@/components/shared/empty-state';
import { SOCIAL_PLATFORM_META, SocialPlatformBadge } from '@/components/shared/menu-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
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
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  useAdminSocialLinksQuery,
  useCreateSocialLinkMutation,
  useDeleteSocialLinkMutation,
  useReorderSocialLinksMutation,
  useUpdateSocialLinkMutation,
} from '../hooks/use-menu-management';

const PLATFORM_HINTS: Record<SocialPlatform, string> = {
  INSTAGRAM: 'Use https://instagram.com/yourhandle',
  FACEBOOK: 'Use https://facebook.com/yourpage',
  YOUTUBE: 'Use https://youtube.com/@yourchannel',
  WHATSAPP: 'Use https://wa.me/919876543210 (digits only with country code)',
  THREADS: 'Use https://threads.net/@yourhandle',
  LINKEDIN: 'Use https://linkedin.com/company/yourbrand',
  X: 'Use https://x.com/yourhandle',
  WEBSITE: 'Any valid https:// (or http://localhost in dev) URL',
  OTHER: 'Any valid https:// destination URL',
};

function SocialLinkFormDialog({
  open,
  onOpenChange,
  businessId,
  initialLink,
  defaultPlatform,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: string;
  initialLink: SocialLinkDto | null;
  defaultPlatform: SocialPlatform;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="overscroll-contain">
        {open ? (
          <SocialLinkFormInner
            key={`${initialLink?.id ?? 'new'}-${defaultPlatform}-${initialLink?.updatedAt ?? '0'}`}
            businessId={businessId}
            initialLink={initialLink}
            defaultPlatform={defaultPlatform}
            onClose={() => onOpenChange(false)}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SocialLinkFormInner({
  businessId,
  initialLink,
  defaultPlatform,
  onClose,
}: {
  businessId: string;
  initialLink: SocialLinkDto | null;
  defaultPlatform: SocialPlatform;
  onClose: () => void;
}) {
  const isEditing = Boolean(initialLink);
  const initialPlat = initialLink?.platform ?? defaultPlatform;

  const [platform, setPlatform] = useState<SocialPlatform>(initialPlat);
  const [label, setLabel] = useState(initialLink?.label ?? SOCIAL_PLATFORM_META[initialPlat].name);
  const [url, setUrl] = useState(initialLink?.url ?? '');
  const [isActive, setIsActive] = useState(initialLink?.isActive ?? true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const platformField = useId();
  const labelField = useId();
  const urlField = useId();
  const activeField = useId();

  const createMutation = useCreateSocialLinkMutation(businessId);
  const updateMutation = useUpdateSocialLinkMutation(businessId);
  const isPending = createMutation.isPending || updateMutation.isPending;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    if (!label.trim()) {
      setErrorMessage('Display label is required.');
      return;
    }
    if (!url.trim()) {
      setErrorMessage('Profile or website URL is required.');
      return;
    }

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({
          linkId: initialLink!.id,
          payload: {
            platform,
            label: label.trim(),
            url: url.trim(),
            isActive,
          },
        });
        toast.success(`Updated "${label.trim()}" link`);
      } else {
        await createMutation.mutateAsync({
          platform,
          label: label.trim(),
          url: url.trim(),
          isActive,
        });
        toast.success(`Added "${label.trim()}" link`);
      }
      onClose();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to save social link';
      setErrorMessage(msg);
      toast.error(msg);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <DialogHeader>
        <DialogTitle>{isEditing ? 'Edit Social Link' : 'Add Social Media Link'}</DialogTitle>
        <DialogDescription>
          Verified https:// links appear on the business QR page when enabled.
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
        <label htmlFor={platformField} className="text-sm font-medium">
          Platform
        </label>
        <Select
          id={platformField}
          value={platform}
          onChange={(e) => {
            const nextPlat = e.target.value as SocialPlatform;
            setPlatform(nextPlat);
            if (!isEditing) {
              setLabel(SOCIAL_PLATFORM_META[nextPlat].name);
            }
          }}
        >
          {SOCIAL_PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {SOCIAL_PLATFORM_META[p].name}
            </option>
          ))}
        </Select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor={labelField} className="text-sm font-medium">
          Button Label <span className="text-destructive">*</span>
        </label>
        <Input
          id={labelField}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Follow us on Instagram"
          maxLength={60}
          required
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor={urlField} className="text-sm font-medium">
          Destination URL <span className="text-destructive">*</span>
        </label>
        <Input
          id={urlField}
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={SOCIAL_PLATFORM_META[platform].placeholder}
          className="font-mono text-xs"
          required
        />
        <p className="text-[11px] text-muted-foreground">{PLATFORM_HINTS[platform]}</p>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
        <div>
          <label htmlFor={activeField} className="text-sm font-medium">
            Show on Customer Page
          </label>
          <p className="text-xs text-muted-foreground">
            Disable to keep placeholder links saved without displaying them publicly.
          </p>
        </div>
        <Switch id={activeField} checked={isActive} onCheckedChange={setIsActive} />
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={isPending}>
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          {isEditing ? 'Save Link' : 'Add Link'}
        </Button>
      </DialogFooter>
    </form>
  );
}

function SortableSocialRow({
  link,
  index,
  total,
  disabledReorder,
  onMove,
  onToggleActive,
  onEdit,
  onDelete,
}: {
  link: SocialLinkDto;
  index: number;
  total: number;
  disabledReorder: boolean;
  onMove: (from: number, to: number) => void;
  onToggleActive: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: link.id,
    disabled: disabledReorder,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5',
        isDragging ? 'z-20 shadow-md ring-2 ring-primary/30' : '',
        !link.isActive ? 'opacity-70' : '',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <button
          type="button"
          aria-label={`Drag to reorder ${link.label}`}
          disabled={disabledReorder}
          className="cursor-grab rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:opacity-40"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4" aria-hidden="true" />
        </button>

        <SocialPlatformBadge platform={link.platform} />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-foreground">{link.label}</span>
            {!link.isActive ? (
              <Badge variant="neutral" className="text-[10px]">
                Disabled
              </Badge>
            ) : null}
          </div>
          <p className="truncate font-mono text-xs text-muted-foreground">{link.url}</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border border-border bg-muted/30 p-0.5">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7"
            aria-label={`Move ${link.label} up`}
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
            aria-label={`Move ${link.label} down`}
            disabled={disabledReorder || index === total - 1}
            onClick={() => onMove(index, index + 1)}
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <Switch
          aria-label={`Toggle ${link.label}`}
          checked={link.isActive}
          onCheckedChange={onToggleActive}
        />

        <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
          <a
            href={link.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${link.label} in new tab`}
          >
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </Button>

        <Button type="button" size="sm" variant="outline" onClick={onEdit}>
          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
          Edit
        </Button>

        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="h-8 w-8 text-destructive hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Remove ${link.label}`}
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}

export function SocialLinksManager({ business }: { business: AdminBusinessDetailDto }) {
  const businessId = business.id;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLink, setEditingLink] = useState<SocialLinkDto | null>(null);
  const [defaultPlatform, setDefaultPlatform] = useState<SocialPlatform>('INSTAGRAM');
  const [deleteTarget, setDeleteTarget] = useState<SocialLinkDto | null>(null);

  const linksQuery = useAdminSocialLinksQuery(businessId);
  const updateMutation = useUpdateSocialLinkMutation(businessId);
  const deleteMutation = useDeleteSocialLinkMutation(businessId);
  const reorderMutation = useReorderSocialLinksMutation(businessId);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const links = linksQuery.data ?? [];
  const activeLinks = links.filter((l) => l.isActive);

  const persistOrder = async (nextOrdered: SocialLinkDto[]) => {
    try {
      await reorderMutation.mutateAsync(nextOrdered.map((l) => l.id));
      toast.success('Social link order updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to reorder social links');
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = links.findIndex((l) => l.id === active.id);
    const newIndex = links.findIndex((l) => l.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    void persistOrder(arrayMove(links, oldIndex, newIndex));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-5 lg:col-span-2">
        {/* Quick Platform Cards */}
        <Card>
          <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="text-base">Add Social Media Channel</CardTitle>
              <CardDescription>
                Choose a platform below or add a custom link to connect with your audience.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingLink(null);
                setDefaultPlatform('OTHER');
                setDialogOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Custom Link
            </Button>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {SOCIAL_PLATFORMS.filter((p) => p !== 'OTHER').map((platform) => {
              const existingCount = links.filter((l) => l.platform === platform).length;
              return (
                <button
                  key={platform}
                  type="button"
                  onClick={() => {
                    setEditingLink(null);
                    setDefaultPlatform(platform);
                    setDialogOpen(true);
                  }}
                  className="flex flex-col items-start gap-2 rounded-xl border border-border bg-muted/20 p-3 text-left transition-colors hover:border-primary/40 hover:bg-muted/50"
                >
                  <SocialPlatformBadge platform={platform} />
                  <div className="flex w-full items-center justify-between text-[11px] text-muted-foreground">
                    <span>{existingCount > 0 ? `${existingCount} added` : 'Not added'}</span>
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </div>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Configured Links List */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configured Links ({links.length})</CardTitle>
            <CardDescription>
              Reorder links or toggle visibility. Disabled links remain saved for later.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {linksQuery.isLoading ? (
              <div className="space-y-2.5">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : links.length === 0 ? (
              <EmptyState
                icon={<Share2 className="h-6 w-6" />}
                title="No social links configured"
                description="Click any platform card above to add Instagram, WhatsApp, YouTube, or a website link."
              />
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={links.map((l) => l.id)}
                  strategy={verticalListSortingStrategy}
                >
                  <div className="space-y-2.5">
                    {links.map((link, idx) => (
                      <SortableSocialRow
                        key={link.id}
                        link={link}
                        index={idx}
                        total={links.length}
                        disabledReorder={reorderMutation.isPending}
                        onMove={(from, to) => void persistOrder(arrayMove(links, from, to))}
                        onToggleActive={() => {
                          void updateMutation
                            .mutateAsync({
                              linkId: link.id,
                              payload: { isActive: !link.isActive },
                            })
                            .then(() =>
                              toast.success(
                                !link.isActive
                                  ? `"${link.label}" enabled`
                                  : `"${link.label}" disabled`,
                              ),
                            )
                            .catch((err) =>
                              toast.error(err instanceof Error ? err.message : 'Update failed'),
                            );
                        }}
                        onEdit={() => {
                          setEditingLink(link);
                          setDefaultPlatform(link.platform);
                          setDialogOpen(true);
                        }}
                        onDelete={() => setDeleteTarget(link)}
                      />
                    ))}
                  </div>
                </SortableContext>
              </DndContext>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Mobile Preview Card */}
      <div>
        <Card className="lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle className="text-base">Customer Social Strip Preview</CardTitle>
            <CardDescription>
              Only active links appear below ({activeLinks.length} active)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-2xl border border-border bg-muted/20 p-4">
              <p className="text-xs font-semibold text-foreground">{business.name}</p>
              <p className="text-[11px] text-muted-foreground">Connect with us</p>
              <div className="mt-3 space-y-2">
                {activeLinks.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    No active social links visible to customers.
                  </p>
                ) : (
                  activeLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-border bg-card px-3 py-2.5 text-xs font-medium transition-colors hover:bg-muted/50"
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
            </div>
          </CardContent>
        </Card>
      </div>

      <SocialLinkFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        businessId={businessId}
        initialLink={editingLink}
        defaultPlatform={defaultPlatform}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title={deleteTarget ? `Remove "${deleteTarget.label}"?` : 'Remove social link?'}
        description="This permanently removes the social link from this business."
        confirmLabel="Remove Link"
        destructive
        isPending={deleteMutation.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteMutation.mutateAsync(deleteTarget.id);
            toast.success(`Removed "${deleteTarget.label}"`);
            setDeleteTarget(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Unable to delete link');
          }
        }}
      />
    </div>
  );
}
