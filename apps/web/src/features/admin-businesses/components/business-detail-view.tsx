'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  ExternalLink,
  Eye,
  KeyRound,
  Loader2,
  MapPin,
  Save,
  Share2,
  Trash2,
  UserPlus,
  UtensilsCrossed,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type {
  AdminBusinessDetailDto,
  AppearanceMode,
  BusinessStatus,
  MediaAssetDto,
  PublicationStatus,
} from '@snapscan/shared';
import { BusinessPreviewCard } from '@/components/shared/business-preview-card';
import {
  CredentialHandoverDialog,
  type CredentialHandoverPayload,
} from '@/components/shared/credential-handover-dialog';
import { MediaUploadDropzone } from '@/components/shared/media-upload-dropzone';
import { UserStatusBadge } from '@/components/shared/status-badges';
import { WeeklyHoursDisplay } from '@/components/shared/weekly-hours-display';
import { WeeklyHoursEditor } from '@/components/shared/weekly-hours-editor';
import {
  fromHourDtosToEditableSchedule,
  toApiHoursPayload,
  validateEditableScheduleClient,
  type EditableWeeklySchedule,
} from '@/components/shared/weekly-hours-utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { BusinessWorkspaceHeader } from './business-workspace-header';
import {
  useAdminOwnersQuery,
  useAssignBusinessOwnerMutation,
  useRemoveBusinessOwnerMutation,
} from '@/features/admin-owners/hooks/use-admin-owners';
import { adminOwnersService } from '@/features/admin-owners/services/admin-owners.service';
import { buildPublicBusinessUrl } from '@/lib/media-url';
import {
  useArchiveBusinessMutation,
  useUpdateBusinessBrandingMutation,
  useUpdateBusinessHoursMutation,
  useUpdateBusinessPublicationMutation,
  useUpdateBusinessStatusMutation,
} from '../hooks/use-admin-businesses';
import { adminBusinessesService } from '../services/admin-businesses.service';

export type DetailTab = 'overview' | 'branding' | 'hours' | 'owners' | 'activity' | 'preview';

export function BusinessDetailView({
  business,
  activeTab: controlledTab,
  onTabChange,
}: {
  business: AdminBusinessDetailDto;
  activeTab?: DetailTab;
  onTabChange?: (tab: DetailTab) => void;
}) {
  const [internalTab, setInternalTab] = useState<DetailTab>('overview');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = onTabChange ?? setInternalTab;
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [handover, setHandover] = useState<CredentialHandoverPayload | null>(null);

  const [pendingStatusAction, setPendingStatusAction] = useState<BusinessStatus | null>(null);
  const [pendingPublicationAction, setPendingPublicationAction] =
    useState<PublicationStatus | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [removeOwnerTarget, setRemoveOwnerTarget] = useState<{
    userId: string;
    fullName: string;
  } | null>(null);

  const statusMutation = useUpdateBusinessStatusMutation(business.id);
  const publicationMutation = useUpdateBusinessPublicationMutation(business.id);
  const archiveMutation = useArchiveBusinessMutation(business.id);
  const brandingMutation = useUpdateBusinessBrandingMutation(business.id);
  const hoursMutation = useUpdateBusinessHoursMutation(business.id);
  const assignOwnerMutation = useAssignBusinessOwnerMutation(business.id);
  const removeOwnerMutation = useRemoveBusinessOwnerMutation(business.id);

  const ownersDirectoryQuery = useAdminOwnersQuery({ page: 1, limit: 50, status: 'ALL' });

  // Editable branding state
  const [logoAsset, setLogoAsset] = useState<MediaAssetDto | null>(
    business.brandingDetail?.logoAsset ?? null,
  );
  const [coverAsset, setCoverAsset] = useState<MediaAssetDto | null>(
    business.brandingDetail?.coverAsset ?? null,
  );
  const [primaryColor, setPrimaryColor] = useState(
    business.brandingDetail?.primaryColor ?? '#0F766E',
  );
  const [secondaryColor, setSecondaryColor] = useState(
    business.brandingDetail?.secondaryColor ?? '#141413',
  );
  const [accentColor, setAccentColor] = useState(business.brandingDetail?.accentColor ?? '#D97706');
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>(
    business.brandingDetail?.appearanceMode ?? 'LIGHT',
  );

  // Editable hours state
  const [hoursSchedule, setHoursSchedule] = useState<EditableWeeklySchedule>(() =>
    fromHourDtosToEditableSchedule(business.hours),
  );

  // Assign owner inline panel state
  const [assignMode, setAssignMode] = useState<'existing' | 'create'>('existing');
  const [selectedExistingUserId, setSelectedExistingUserId] = useState('');
  const [newOwnerFullName, setNewOwnerFullName] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newOwnerPhone, setNewOwnerPhone] = useState('');

  const isArchived = Boolean(business.archivedAt);
  const publicUrl = buildPublicBusinessUrl(business.slug);

  const assignedOwnerIds = new Set(business.members.map((m) => m.userId));
  const assignableOwners = (ownersDirectoryQuery.data?.items ?? []).filter(
    (owner) => !assignedOwnerIds.has(owner.id),
  );

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedUrl(true);
      toast.success('Public business URL copied');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.error('Clipboard copy failed');
    }
  };

  const handleSaveBranding = async () => {
    try {
      await brandingMutation.mutateAsync({
        logoAssetId: logoAsset?.id ?? null,
        coverAssetId: coverAsset?.id ?? null,
        primaryColor: primaryColor.toUpperCase(),
        secondaryColor: secondaryColor.toUpperCase(),
        accentColor: accentColor.toUpperCase(),
        appearanceMode,
      });
      toast.success('Branding & media updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update branding');
    }
  };

  const handleSaveHours = async () => {
    const errors = validateEditableScheduleClient(hoursSchedule);
    if (errors.length > 0) {
      toast.error(errors[0]!);
      return;
    }
    try {
      await hoursMutation.mutateAsync(toApiHoursPayload(hoursSchedule));
      toast.success('Opening hours saved');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update business hours');
    }
  };

  const handleAssignOwner = async () => {
    try {
      const payload =
        assignMode === 'existing'
          ? { mode: 'existing' as const, userId: selectedExistingUserId }
          : {
              mode: 'create' as const,
              fullName: newOwnerFullName.trim(),
              email: newOwnerEmail.trim().toLowerCase(),
              phone: newOwnerPhone.trim() || null,
            };

      const res = await assignOwnerMutation.mutateAsync(payload);
      toast.success(`${res.member.fullName} assigned to ${business.name}`);
      setSelectedExistingUserId('');
      setNewOwnerFullName('');
      setNewOwnerEmail('');
      setNewOwnerPhone('');

      if (res.ownerCreated && res.generatedTemporaryPassword) {
        setHandover({
          ownerName: res.member.fullName,
          email: res.member.email,
          temporaryPassword: res.generatedTemporaryPassword,
          contextLabel: `New owner assigned to ${business.name}. Share this temporary login once.`,
        });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to assign business owner');
    }
  };

  const handleResetOwnerPassword = async (owner: {
    userId: string;
    fullName: string;
    email: string;
  }) => {
    try {
      const res = await adminOwnersService.resetOwnerPassword(owner.userId);
      setHandover({
        ownerName: owner.fullName,
        email: res.email,
        temporaryPassword: res.generatedTemporaryPassword,
        contextLabel: `Password reset completed for ${owner.fullName}. Previous active sessions were revoked.`,
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to reset owner password');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <BusinessWorkspaceHeader
        business={business}
        activeSection={activeTab}
        onSelectDetailTab={setActiveTab}
        actions={
          <>
            <Button
              size="sm"
              variant={activeTab === 'preview' ? 'secondary' : 'outline'}
              onClick={() => setActiveTab(activeTab === 'preview' ? 'overview' : 'preview')}
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              Profile Preview
            </Button>

            {!isArchived ? (
              <>
                {business.publicationStatus !== 'PUBLISHED' ? (
                  <Button
                    size="sm"
                    disabled={business.status !== 'ACTIVE'}
                    onClick={() => setPendingPublicationAction('PUBLISHED')}
                  >
                    Publish Live
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPendingPublicationAction('UNPUBLISHED')}
                  >
                    Unpublish
                  </Button>
                )}

                {business.status === 'ACTIVE' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPendingStatusAction('SUSPENDED')}
                  >
                    Suspend
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setPendingStatusAction('ACTIVE')}
                  >
                    Activate
                  </Button>
                )}

                <Button size="sm" variant="destructive" onClick={() => setArchiveConfirmOpen(true)}>
                  <Archive className="h-4 w-4" aria-hidden="true" />
                  Archive
                </Button>
              </>
            ) : null}
          </>
        }
      />

      {/* Tab 1: Overview */}
      {activeTab === 'overview' ? (
        <div role="tabpanel" id="tabpanel-overview" className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Business Identity & Public Link</CardTitle>
                <CardDescription>{business.tagline ?? 'No tagline configured yet'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/30 p-3.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted-foreground">Public Profile URL</p>
                    <p className="truncate font-mono text-xs text-foreground">{publicUrl}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => void handleCopyPublicUrl()}>
                    {copiedUrl ? (
                      <Check
                        className="h-3.5 w-3.5 text-[var(--status-success)]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    Copy URL
                  </Button>
                </div>

                {business.description ? (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Description</p>
                    <p className="mt-1 leading-relaxed text-foreground">{business.description}</p>
                  </div>
                ) : null}

                <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted-foreground">Public Email</dt>
                    <dd className="font-medium">{business.email ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Business Phone</dt>
                    <dd className="font-medium">{business.phone ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">WhatsApp Contact</dt>
                    <dd className="font-medium">{business.whatsappNumber ?? '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Website</dt>
                    <dd className="truncate font-medium">
                      {business.websiteUrl ? (
                        <a
                          href={business.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary underline-offset-4 hover:underline"
                        >
                          {business.websiteUrl}
                        </a>
                      ) : (
                        '—'
                      )}
                    </dd>
                  </div>
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Location & Address</CardTitle>
                  <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {business.address ? (
                  <>
                    <p className="font-medium text-foreground">{business.address.addressLine1}</p>
                    {business.address.addressLine2 ? (
                      <p className="text-muted-foreground">{business.address.addressLine2}</p>
                    ) : null}
                    <p className="text-muted-foreground">
                      {business.address.city}, {business.address.state}{' '}
                      {business.address.postalCode} · {business.address.country}
                    </p>
                    {business.address.googleMapsUrl ? (
                      <a
                        href={business.address.googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 pt-1 text-xs font-medium text-primary hover:underline"
                      >
                        Open in Google Maps
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </>
                ) : (
                  <p className="text-muted-foreground">No address configured.</p>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Menu & Social Workspace</CardTitle>
                <CardDescription>
                  Configure catalog categories, pricing variants, and verified social links
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2">
                <Button variant="default" size="sm" className="justify-start" asChild>
                  <Link href={`/admin/businesses/${business.id}/menu`}>
                    <UtensilsCrossed className="h-4 w-4" aria-hidden="true" />
                    Open Menu Builder
                  </Link>
                </Button>
                <Button variant="outline" size="sm" className="justify-start" asChild>
                  <Link href={`/admin/businesses/${business.id}/social-media`}>
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    Configure Social Media
                  </Link>
                </Button>
                <Button variant="outline" size="sm" className="justify-start" asChild>
                  <Link href={`/admin/businesses/${business.id}/menu/preview`}>
                    <Eye className="h-4 w-4" aria-hidden="true" />
                    Preview Customer Menu
                  </Link>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Weekly Opening Hours</CardTitle>
                <CardDescription>{business.timezone}</CardDescription>
              </CardHeader>
              <CardContent>
                <WeeklyHoursDisplay hours={business.hours} />
              </CardContent>
            </Card>
          </div>
        </div>
      ) : null}

      {/* Tab 2: Branding & Media */}
      {activeTab === 'branding' ? (
        <Card role="tabpanel" id="tabpanel-branding">
          <CardHeader>
            <CardTitle className="text-base">Branding & Visual Identity</CardTitle>
            <CardDescription>
              Upload optimized images (EXIF stripped, transparency preserved) and configure theme
              colors.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-5 md:grid-cols-2">
              <MediaUploadDropzone
                label="Business Logo"
                hint="PNG, JPEG, or WebP · Max 5 MB"
                aspectLabel="1:1 recommended"
                disabled={isArchived}
                currentAsset={logoAsset}
                onUpload={(file, onProgress) =>
                  adminBusinessesService
                    .uploadMedia({
                      file,
                      purpose: 'BUSINESS_LOGO',
                      businessId: business.id,
                      onProgress,
                    })
                    .then((asset) => {
                      setLogoAsset(asset);
                      return asset;
                    })
                }
                onRemove={() => setLogoAsset(null)}
              />

              <MediaUploadDropzone
                label="Cover Image"
                hint="JPEG, PNG, or WebP · Max 5 MB"
                aspectLabel="16:9 recommended"
                disabled={isArchived}
                currentAsset={coverAsset}
                onUpload={(file, onProgress) =>
                  adminBusinessesService
                    .uploadMedia({
                      file,
                      purpose: 'BUSINESS_COVER',
                      businessId: business.id,
                      onProgress,
                    })
                    .then((asset) => {
                      setCoverAsset(asset);
                      return asset;
                    })
                }
                onRemove={() => setCoverAsset(null)}
              />
            </div>

            <div className="grid gap-4 border-t border-border pt-5 sm:grid-cols-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Primary Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={isArchived}
                    value={/^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : '#0F766E'}
                    onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-input p-1"
                  />
                  <Input
                    disabled={isArchived}
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Secondary Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={isArchived}
                    value={/^#[0-9A-Fa-f]{6}$/.test(secondaryColor) ? secondaryColor : '#141413'}
                    onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-input p-1"
                  />
                  <Input
                    disabled={isArchived}
                    value={secondaryColor}
                    onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    disabled={isArchived}
                    value={/^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#D97706'}
                    onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                    className="h-10 w-12 cursor-pointer rounded-lg border border-input p-1"
                  />
                  <Input
                    disabled={isArchived}
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">Theme Mode</label>
                <Select
                  disabled={isArchived}
                  value={appearanceMode}
                  onChange={(e) => setAppearanceMode(e.target.value as AppearanceMode)}
                >
                  <option value="LIGHT">Light</option>
                  <option value="DARK">Dark</option>
                  <option value="SYSTEM">System</option>
                </Select>
              </div>
            </div>

            {!isArchived ? (
              <div className="flex justify-end">
                <Button
                  disabled={brandingMutation.isPending}
                  onClick={() => void handleSaveBranding()}
                >
                  {brandingMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  Save Branding
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Tab 3: Business Hours */}
      {activeTab === 'hours' ? (
        <Card role="tabpanel" id="tabpanel-hours">
          <CardHeader>
            <CardTitle className="text-base">Weekly Opening Schedule</CardTitle>
            <CardDescription>
              Timezone: {business.timezone}. Multiple periods per day, closed days, and overnight
              hours supported.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <WeeklyHoursEditor schedule={hoursSchedule} onChange={setHoursSchedule} />
            {!isArchived ? (
              <div className="flex justify-end">
                <Button disabled={hoursMutation.isPending} onClick={() => void handleSaveHours()}>
                  {hoursMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-4 w-4" aria-hidden="true" />
                  )}
                  Save Weekly Hours
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Tab 4: Owners */}
      {activeTab === 'owners' ? (
        <div role="tabpanel" id="tabpanel-owners" className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-base">Assigned Business Owners</CardTitle>
              <CardDescription>
                Active businesses must retain at least one assigned owner account.
              </CardDescription>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {business.members.length > 0 ? (
                business.members.map((member) => (
                  <div
                    key={member.membershipId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/admin/owners/${member.userId}`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {member.fullName}
                        </Link>
                        <UserStatusBadge status={member.status} />
                      </div>
                      <p className="font-mono text-xs text-muted-foreground">{member.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {member.mustChangePassword
                          ? 'Temporary password pending first change'
                          : 'Password verified'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleResetOwnerPassword(member)}
                      >
                        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset Password
                      </Button>
                      {!isArchived ? (
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove ${member.fullName}`}
                          disabled={business.status === 'ACTIVE' && business.members.length <= 1}
                          onClick={() =>
                            setRemoveOwnerTarget({
                              userId: member.userId,
                              fullName: member.fullName,
                            })
                          }
                          className="text-destructive"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  No business owners assigned yet.
                </p>
              )}
            </CardContent>
          </Card>

          {!isArchived ? (
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Assign Owner</CardTitle>
                <CardDescription>
                  Attach an existing owner or provision a new owner account.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={assignMode === 'existing' ? 'default' : 'outline'}
                    onClick={() => setAssignMode('existing')}
                  >
                    Existing Owner
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={assignMode === 'create' ? 'default' : 'outline'}
                    onClick={() => setAssignMode('create')}
                  >
                    Create New
                  </Button>
                </div>

                {assignMode === 'existing' ? (
                  <div className="space-y-3">
                    <Select
                      aria-label="Select existing owner"
                      value={selectedExistingUserId}
                      onChange={(e) => setSelectedExistingUserId(e.target.value)}
                    >
                      <option value="">Choose an owner account...</option>
                      {assignableOwners.map((owner) => (
                        <option key={owner.id} value={owner.id}>
                          {owner.fullName} ({owner.email})
                        </option>
                      ))}
                    </Select>
                    <Button
                      className="w-full"
                      disabled={!selectedExistingUserId || assignOwnerMutation.isPending}
                      onClick={() => void handleAssignOwner()}
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Assign Selected Owner
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Input
                      placeholder="Full name"
                      value={newOwnerFullName}
                      onChange={(e) => setNewOwnerFullName(e.target.value)}
                    />
                    <Input
                      type="email"
                      placeholder="Email address"
                      value={newOwnerEmail}
                      onChange={(e) => setNewOwnerEmail(e.target.value)}
                    />
                    <Input
                      placeholder="Phone (optional)"
                      value={newOwnerPhone}
                      onChange={(e) => setNewOwnerPhone(e.target.value)}
                    />
                    <Button
                      className="w-full"
                      disabled={
                        !newOwnerFullName.trim() ||
                        !newOwnerEmail.trim() ||
                        assignOwnerMutation.isPending
                      }
                      onClick={() => void handleAssignOwner()}
                    >
                      <UserPlus className="h-4 w-4" aria-hidden="true" />
                      Create & Assign Owner
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* Tab 5: Activity */}
      {activeTab === 'activity' ? (
        <Card role="tabpanel" id="tabpanel-activity">
          <CardHeader>
            <CardTitle className="text-base">Audit Activity Log</CardTitle>
            <CardDescription>
              Recent tenant configuration, owner, and lifecycle events
            </CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {business.recentAuditLogs.length > 0 ? (
              business.recentAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <p className="font-mono text-xs font-semibold text-foreground">{log.action}</p>
                    <p className="text-xs text-muted-foreground">
                      By {log.actorName ?? 'System'} ({log.actorEmail ?? 'system'}) ·{' '}
                      {log.entityType}
                    </p>
                  </div>
                  <time className="font-mono text-xs text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </time>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No audit events recorded.
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* Tab 6: Preview */}
      {activeTab === 'preview' ? (
        <div role="tabpanel" id="tabpanel-preview" className="mx-auto max-w-md">
          <BusinessPreviewCard
            data={{
              name: business.name,
              slug: business.slug,
              categoryName: business.category?.name,
              tagline: business.tagline,
              description: business.description,
              currency: business.currency,
              timezone: business.timezone,
              primaryColor,
              secondaryColor,
              accentColor,
              appearanceMode,
              logoUrl: logoAsset?.url ?? null,
              coverUrl: coverAsset?.url ?? null,
              contact: {
                email: business.email,
                phone: business.phone,
                whatsappNumber: business.whatsappNumber,
                websiteUrl: business.websiteUrl,
              },
              address: business.address,
              hours: toApiHoursPayload(hoursSchedule),
            }}
          />
        </div>
      ) : null}

      {/* Confirmation Dialogs */}
      <ConfirmDialog
        open={Boolean(pendingStatusAction)}
        onOpenChange={(open) => {
          if (!open) setPendingStatusAction(null);
        }}
        title={`Change Status to ${pendingStatusAction ?? ''}?`}
        description={
          pendingStatusAction === 'SUSPENDED'
            ? 'Suspending this business immediately blocks owner operational access and hides the public page.'
            : 'Activating this business restores owner access.'
        }
        destructive={pendingStatusAction === 'SUSPENDED'}
        isPending={statusMutation.isPending}
        confirmLabel={`Confirm ${pendingStatusAction ?? ''}`}
        onConfirm={async () => {
          if (!pendingStatusAction) return;
          try {
            await statusMutation.mutateAsync({ status: pendingStatusAction });
            toast.success(`Business marked ${pendingStatusAction}`);
            setPendingStatusAction(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Status update failed');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingPublicationAction)}
        onOpenChange={(open) => {
          if (!open) setPendingPublicationAction(null);
        }}
        title={
          pendingPublicationAction === 'PUBLISHED'
            ? 'Publish Business Storefront Live?'
            : 'Unpublish Public Storefront?'
        }
        description={
          pendingPublicationAction === 'PUBLISHED'
            ? `Publishing makes /b/${business.slug} visible without authentication and locks the business URL slug permanently.`
            : 'Unpublishing removes /b/' + business.slug + ' from public customer access.'
        }
        isPending={publicationMutation.isPending}
        confirmLabel={pendingPublicationAction === 'PUBLISHED' ? 'Publish Live' : 'Unpublish'}
        onConfirm={async () => {
          if (!pendingPublicationAction) return;
          try {
            await publicationMutation.mutateAsync(pendingPublicationAction);
            toast.success(
              pendingPublicationAction === 'PUBLISHED'
                ? 'Business is now published live'
                : 'Business unpublished',
            );
            setPendingPublicationAction(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Publication update failed');
          }
        }}
      />

      <ConfirmDialog
        open={archiveConfirmOpen}
        onOpenChange={setArchiveConfirmOpen}
        title="Archive Business Safely?"
        description="Archiving sets the business to INACTIVE & UNPUBLISHED, sets archivedAt, disables public access, and preserves owner accounts and audit logs safely."
        destructive
        confirmLabel="Archive Business"
        isPending={archiveMutation.isPending}
        onConfirm={async () => {
          try {
            await archiveMutation.mutateAsync();
            toast.success('Business archived cleanly');
            setArchiveConfirmOpen(false);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Failed to archive business');
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(removeOwnerTarget)}
        onOpenChange={(open) => {
          if (!open) setRemoveOwnerTarget(null);
        }}
        title={`Remove ${removeOwnerTarget?.fullName ?? 'Owner'}?`}
        description="This revokes the owner's membership access to this business without deleting their user account."
        destructive
        confirmLabel="Remove Owner"
        isPending={removeOwnerMutation.isPending}
        onConfirm={async () => {
          if (!removeOwnerTarget) return;
          try {
            await removeOwnerMutation.mutateAsync(removeOwnerTarget.userId);
            toast.success('Owner removed from business');
            setRemoveOwnerTarget(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Failed to remove owner');
          }
        }}
      />

      <CredentialHandoverDialog payload={handover} onClose={() => setHandover(null)} />
    </div>
  );
}
