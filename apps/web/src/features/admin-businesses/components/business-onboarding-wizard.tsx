'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  Loader2,
  RefreshCw,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import { slugifyBusinessName, type AppearanceMode, type MediaAssetDto } from '@snapscan/shared';
import { BusinessPreviewCard } from '@/components/shared/business-preview-card';
import {
  CredentialHandoverDialog,
  type CredentialHandoverPayload,
} from '@/components/shared/credential-handover-dialog';
import { MediaUploadDropzone } from '@/components/shared/media-upload-dropzone';
import { UserStatusBadge } from '@/components/shared/status-badges';
import { WeeklyHoursEditor } from '@/components/shared/weekly-hours-editor';
import {
  createDefaultEditableSchedule,
  toApiHoursPayload,
  validateEditableScheduleClient,
  type EditableWeeklySchedule,
} from '@/components/shared/weekly-hours-utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAdminOwnersQuery } from '@/features/admin-owners/hooks/use-admin-owners';
import { publicEnv } from '@/config/env';
import {
  useBusinessCategoriesQuery,
  useCreateBusinessMutation,
} from '../hooks/use-admin-businesses';
import { adminBusinessesService } from '../services/admin-businesses.service';

const WIZARD_STEPS = [
  { id: 1, title: 'Business Info', subtitle: 'Name, category & contact details' },
  { id: 2, title: 'Location & Hours', subtitle: 'Address, timezone & weekly schedule' },
  { id: 3, title: 'Branding & Media', subtitle: 'Logo, cover & palette' },
  { id: 4, title: 'Business Owner', subtitle: 'Create or assign owner account' },
  { id: 5, title: 'Public URL & Preview', subtitle: 'Slug verification & storefront check' },
  { id: 6, title: 'Review & Launch', subtitle: 'Status, visibility & create' },
] as const;

const COLOR_PRESETS = [
  { name: 'Deep Jade', primary: '#0F766E', secondary: '#141413', accent: '#D97706' },
  { name: 'Espresso Bronze', primary: '#78350F', secondary: '#1C1917', accent: '#EA580C' },
  { name: 'Royal Indigo', primary: '#3730A3', secondary: '#0F172A', accent: '#06B6D4' },
  { name: 'Rosewater Salon', primary: '#9D174D', secondary: '#1F2937', accent: '#F59E0B' },
] as const;

const CURRENCY_OPTIONS = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'] as const;
const TIMEZONE_OPTIONS = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'UTC',
] as const;

interface SlugCheckState {
  checking: boolean;
  checkedSlug: string;
  available: boolean | null;
  reserved: boolean;
  reason?: string;
}

export function BusinessOnboardingWizard() {
  const router = useRouter();
  const categoriesQuery = useBusinessCategoriesQuery();
  const ownersQuery = useAdminOwnersQuery({ page: 1, limit: 50, status: 'ALL' });
  const createBusinessMutation = useCreateBusinessMutation();

  const [step, setStep] = useState(1);
  const [showMobilePreview, setShowMobilePreview] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [createdHandover, setCreatedHandover] = useState<CredentialHandoverPayload | null>(null);
  const [createdBusinessId, setCreatedBusinessId] = useState<string | null>(null);

  // Step 1 — Business Info
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [currency, setCurrency] = useState('INR');
  const [defaultLanguage, setDefaultLanguage] = useState('en');

  // Step 2 — Location & Hours
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('India');
  const [postalCode, setPostalCode] = useState('');
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [hoursSchedule, setHoursSchedule] = useState<EditableWeeklySchedule>(() =>
    createDefaultEditableSchedule(),
  );

  // Step 3 — Branding & Media
  const [logoAsset, setLogoAsset] = useState<MediaAssetDto | null>(null);
  const [coverAsset, setCoverAsset] = useState<MediaAssetDto | null>(null);
  const [primaryColor, setPrimaryColor] = useState('#0F766E');
  const [secondaryColor, setSecondaryColor] = useState('#141413');
  const [accentColor, setAccentColor] = useState('#D97706');
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>('LIGHT');

  // Step 4 — Business Owner
  const [ownerMode, setOwnerMode] = useState<'create' | 'existing'>('create');
  const [existingOwnerId, setExistingOwnerId] = useState('');
  const [ownerSearch, setOwnerSearch] = useState('');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [newOwnerEmail, setNewOwnerEmail] = useState('');
  const [newOwnerPhone, setNewOwnerPhone] = useState('');

  // Step 5 — Public URL Slug
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [slugState, setSlugState] = useState<SlugCheckState>({
    checking: false,
    checkedSlug: '',
    available: null,
    reserved: false,
  });

  // Step 6 — Activation & Launch
  const [initialStatus, setInitialStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [publicationStatus, setPublicationStatus] = useState<'DRAFT' | 'PUBLISHED'>('DRAFT');

  const resolvedCategoryId = categoryId || categoriesQuery.data?.[0]?.id || '';

  // Debounced live slug check (all setState calls happen asynchronously inside timer/promise callbacks)
  useEffect(() => {
    const candidate = slug.trim().toLowerCase();
    if (!candidate) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      if (cancelled) return;
      setSlugState((prev) => ({ ...prev, checking: true }));
      void adminBusinessesService
        .checkSlug(candidate)
        .then((res) => {
          if (cancelled) return;
          setSlugState({
            checking: false,
            checkedSlug: res.slug,
            available: res.available,
            reserved: res.reserved,
            reason: res.reason,
          });
        })
        .catch(() => {
          if (cancelled) return;
          setSlugState({
            checking: false,
            checkedSlug: candidate,
            available: false,
            reserved: false,
            reason: 'Unable to check slug availability right now',
          });
        });
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug]);

  const trimmedSlugCandidate = slug.trim().toLowerCase();
  const effectiveSlugState: SlugCheckState = !trimmedSlugCandidate
    ? { checking: false, checkedSlug: '', available: null, reserved: false }
    : slugState;

  const isDirty = Boolean(
    name.trim() ||
    addressLine1.trim() ||
    logoAsset ||
    coverAsset ||
    newOwnerEmail.trim() ||
    existingOwnerId,
  );

  // Warn before accidental tab close / reload when onboarding form has data
  useEffect(() => {
    if (!isDirty || createdBusinessId) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, createdBusinessId]);

  const selectedCategory = useMemo(
    () => categoriesQuery.data?.find((c) => c.id === resolvedCategoryId) ?? null,
    [categoriesQuery.data, resolvedCategoryId],
  );

  const filteredOwners = useMemo(() => {
    const all = ownersQuery.data?.items ?? [];
    const term = ownerSearch.trim().toLowerCase();
    if (!term) return all;
    return all.filter(
      (o) => o.fullName.toLowerCase().includes(term) || o.email.toLowerCase().includes(term),
    );
  }, [ownersQuery.data, ownerSearch]);

  const selectedExistingOwner = useMemo(
    () => (ownersQuery.data?.items ?? []).find((o) => o.id === existingOwnerId) ?? null,
    [ownersQuery.data, existingOwnerId],
  );

  const validateCurrentStep = (targetStep: number): string | null => {
    if (targetStep === 1) {
      if (name.trim().length < 2) return 'Enter a business name (minimum 2 characters).';
      if (!resolvedCategoryId) return 'Select a business category.';
      if (websiteUrl.trim() && !/^https?:\/\//i.test(websiteUrl.trim())) {
        return 'Website URL must start with http:// or https://.';
      }
      return null;
    }

    if (targetStep === 2) {
      if (addressLine1.trim().length < 2) return 'Enter Address Line 1.';
      if (city.trim().length < 2) return 'Enter City.';
      if (stateName.trim().length < 2) return 'Enter State.';
      if (country.trim().length < 2) return 'Enter Country.';
      if (postalCode.trim().length < 3) return 'Enter Postal Code.';
      if (googleMapsUrl.trim() && !/^https?:\/\//i.test(googleMapsUrl.trim())) {
        return 'Google Maps URL must start with http:// or https://.';
      }
      const hoursErrors = validateEditableScheduleClient(hoursSchedule);
      if (hoursErrors.length > 0) return hoursErrors[0]!;
      return null;
    }

    if (targetStep === 3) {
      const hexRe = /^#[0-9A-Fa-f]{6}$/;
      if (!hexRe.test(primaryColor) || !hexRe.test(secondaryColor) || !hexRe.test(accentColor)) {
        return 'Brand colors must be valid 6-digit hex values like #0F766E.';
      }
      return null;
    }

    if (targetStep === 4) {
      if (ownerMode === 'existing') {
        if (!existingOwnerId) return 'Select an existing business owner account.';
      } else {
        if (newOwnerName.trim().length < 2) return 'Enter owner full name.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newOwnerEmail.trim())) {
          return 'Enter a valid email address for the new business owner.';
        }
      }
      return null;
    }

    if (targetStep === 5) {
      const cleanSlug = slug.trim().toLowerCase();
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug) || cleanSlug.length < 3) {
        return 'Enter a valid URL slug (at least 3 lowercase alphanumeric/hyphen characters).';
      }
      if (effectiveSlugState.checking) return 'Waiting for slug availability check to complete...';
      if (effectiveSlugState.checkedSlug === cleanSlug && effectiveSlugState.available === false) {
        return effectiveSlugState.reason ?? 'Choose an available public business URL slug.';
      }
      return null;
    }

    return null;
  };

  const handleNext = () => {
    const err = validateCurrentStep(step);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    setStep((prev) => Math.min(6, prev + 1));
  };

  const handleBack = () => {
    setStepError(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleSubmit = async () => {
    for (let s = 1; s <= 5; s += 1) {
      const err = validateCurrentStep(s);
      if (err) {
        setStep(s);
        setStepError(err);
        return;
      }
    }

    setStepError(null);
    try {
      const res = await createBusinessMutation.mutateAsync({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        categoryId: resolvedCategoryId,
        tagline: tagline.trim() || null,
        description: description.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        whatsappNumber: whatsappNumber.trim() || null,
        websiteUrl: websiteUrl.trim() || null,
        currency,
        timezone,
        defaultLanguage,
        address: {
          addressLine1: addressLine1.trim(),
          addressLine2: addressLine2.trim() || null,
          city: city.trim(),
          state: stateName.trim(),
          country: country.trim(),
          postalCode: postalCode.trim(),
          googleMapsUrl: googleMapsUrl.trim() || null,
        },
        hours: toApiHoursPayload(hoursSchedule),
        branding: {
          logoAssetId: logoAsset?.id ?? null,
          coverAssetId: coverAsset?.id ?? null,
          primaryColor: primaryColor.toUpperCase(),
          secondaryColor: secondaryColor.toUpperCase(),
          accentColor: accentColor.toUpperCase(),
          appearanceMode,
        },
        owner:
          ownerMode === 'existing'
            ? { mode: 'existing', userId: existingOwnerId }
            : {
                mode: 'create',
                fullName: newOwnerName.trim(),
                email: newOwnerEmail.trim().toLowerCase(),
                phone: newOwnerPhone.trim() || null,
              },
        initialStatus,
        publicationStatus,
      });

      setCreatedBusinessId(res.business.id);
      toast.success(`${res.business.name} onboarded successfully!`);

      if (res.ownerCreated && res.generatedTemporaryPassword) {
        const createdOwner = res.business.members[0];
        setCreatedHandover({
          ownerName: createdOwner?.fullName ?? newOwnerName.trim(),
          email: createdOwner?.email ?? newOwnerEmail.trim().toLowerCase(),
          temporaryPassword: res.generatedTemporaryPassword,
          contextLabel: `${res.business.name} (/b/${res.business.slug}) is configured and linked to this new owner account.`,
        });
      } else {
        router.push(`/admin/businesses/${res.business.id}`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to complete business onboarding';
      setStepError(message);
      toast.error(message);
    }
  };

  const previewData = {
    name,
    slug,
    categoryName: selectedCategory?.name,
    tagline,
    description,
    currency,
    timezone,
    primaryColor,
    secondaryColor,
    accentColor,
    appearanceMode,
    logoUrl: logoAsset?.url ?? null,
    coverUrl: coverAsset?.url ?? null,
    contact: { email, phone, whatsappNumber, websiteUrl },
    address: {
      addressLine1,
      addressLine2,
      city,
      state: stateName,
      country,
      postalCode,
      googleMapsUrl,
    },
    hours: toApiHoursPayload(hoursSchedule),
  };

  const progressPct = Math.round((step / WIZARD_STEPS.length) * 100);
  const publicBaseOrigin = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/+$/, '');

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & progress */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/admin/businesses')}
            className="-ml-2"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Businesses
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight">Onboard New Business</h1>
          <p className="text-sm text-muted-foreground">
            Step {step} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step - 1]!.title} —{' '}
            {WIZARD_STEPS[step - 1]!.subtitle}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="xl:hidden"
          onClick={() => setShowMobilePreview((prev) => !prev)}
        >
          <Eye className="h-4 w-4" aria-hidden="true" />
          {showMobilePreview ? 'Hide Preview' : 'Live Preview'}
        </Button>
      </div>

      <div className="space-y-3">
        <Progress value={progressPct} label={`Onboarding step ${step} of 6`} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          {WIZARD_STEPS.map((item) => {
            const active = item.id === step;
            const completed = item.id < step;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id <= step) {
                    setStepError(null);
                    setStep(item.id);
                  }
                }}
                disabled={item.id > step}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                  active
                    ? 'border-primary bg-accent/60 text-foreground font-semibold'
                    : completed
                      ? 'border-border bg-card text-foreground hover:bg-muted/50 cursor-pointer'
                      : 'border-border/60 bg-muted/30 text-muted-foreground cursor-not-allowed'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                    completed
                      ? 'bg-[var(--status-success)] text-white'
                      : active
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {completed ? <Check className="h-3 w-3" aria-hidden="true" /> : item.id}
                </span>
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      {stepError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-[var(--status-error-bg)] p-3.5 text-sm text-[var(--status-error)]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{stepError}</span>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Active step form */}
        <Card>
          <CardHeader>
            <CardTitle>{WIZARD_STEPS[step - 1]!.title}</CardTitle>
            <CardDescription>{WIZARD_STEPS[step - 1]!.subtitle}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            {step === 1 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="wiz-name" className="text-sm font-medium">
                    Business Name <span className="text-destructive">*</span>
                  </label>
                  <Input
                    id="wiz-name"
                    placeholder="e.g. TeaStreet Artisanal Cafe"
                    value={name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!slugManuallyEdited) {
                        setSlug(slugifyBusinessName(nextName));
                      }
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wiz-category" className="text-sm font-medium">
                    Category <span className="text-destructive">*</span>
                  </label>
                  <Select
                    id="wiz-category"
                    value={resolvedCategoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                  >
                    {(categoriesQuery.data ?? []).map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-currency" className="text-sm font-medium">
                      Currency
                    </label>
                    <Select
                      id="wiz-currency"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                    >
                      {CURRENCY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-lang" className="text-sm font-medium">
                      Language
                    </label>
                    <Input
                      id="wiz-lang"
                      value={defaultLanguage}
                      onChange={(e) => setDefaultLanguage(e.target.value)}
                      placeholder="en"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="wiz-tagline" className="text-sm font-medium">
                    Tagline
                  </label>
                  <Input
                    id="wiz-tagline"
                    placeholder="Freshly brewed Assam blends & sourdough bakehouse"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="wiz-desc" className="text-sm font-medium">
                    Short Description
                  </label>
                  <Textarea
                    id="wiz-desc"
                    placeholder="Share what makes this business special for customers scanning your menu..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wiz-email" className="text-sm font-medium">
                    Public Business Email
                  </label>
                  <Input
                    id="wiz-email"
                    type="email"
                    placeholder="hello@teastreet.in"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wiz-phone" className="text-sm font-medium">
                    Business Phone
                  </label>
                  <Input
                    id="wiz-phone"
                    placeholder="+91 98765 43210"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wiz-whatsapp" className="text-sm font-medium">
                    WhatsApp Contact Number (Optional)
                  </label>
                  <Input
                    id="wiz-whatsapp"
                    placeholder="+91 98765 43210"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="wiz-web" className="text-sm font-medium">
                    Website URL (Optional)
                  </label>
                  <Input
                    id="wiz-web"
                    type="url"
                    placeholder="https://teastreet.in"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                  />
                </div>
              </div>
            ) : null}

            {step === 2 ? (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wiz-addr1" className="text-sm font-medium">
                      Address Line 1 <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="wiz-addr1"
                      placeholder="14 Park Street, Ground Floor"
                      value={addressLine1}
                      onChange={(e) => setAddressLine1(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-2">
                    <label htmlFor="wiz-addr2" className="text-sm font-medium">
                      Address Line 2 (Optional)
                    </label>
                    <Input
                      id="wiz-addr2"
                      placeholder="Landmark, suite, or complex name"
                      value={addressLine2}
                      onChange={(e) => setAddressLine2(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-city" className="text-sm font-medium">
                      City <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="wiz-city"
                      placeholder="Kolkata"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-state" className="text-sm font-medium">
                      State <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="wiz-state"
                      placeholder="West Bengal"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-country" className="text-sm font-medium">
                      Country <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="wiz-country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-postal" className="text-sm font-medium">
                      Postal Code <span className="text-destructive">*</span>
                    </label>
                    <Input
                      id="wiz-postal"
                      placeholder="700016"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-tz" className="text-sm font-medium">
                      Business Timezone <span className="text-destructive">*</span>
                    </label>
                    <Select
                      id="wiz-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-maps" className="text-sm font-medium">
                      Google Maps URL (Optional)
                    </label>
                    <Input
                      id="wiz-maps"
                      type="url"
                      placeholder="https://maps.google.com/?q=..."
                      value={googleMapsUrl}
                      onChange={(e) => setGoogleMapsUrl(e.target.value)}
                    />
                  </div>
                </div>

                <div className="border-t border-border pt-5">
                  <h2 className="mb-3 text-sm font-semibold text-foreground">
                    Weekly Opening Hours
                  </h2>
                  <WeeklyHoursEditor schedule={hoursSchedule} onChange={setHoursSchedule} />
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="space-y-6">
                <div className="grid gap-5 md:grid-cols-2">
                  <MediaUploadDropzone
                    label="Business Logo"
                    hint="PNG (transparent supported), JPEG, or WebP · Max 5 MB"
                    aspectLabel="Recommended 1:1 (up to 1024px)"
                    currentAsset={logoAsset}
                    onUpload={(file, onProgress) =>
                      adminBusinessesService
                        .uploadMedia({ file, purpose: 'BUSINESS_LOGO', onProgress })
                        .then((asset) => {
                          setLogoAsset(asset);
                          return asset;
                        })
                    }
                    onRemove={() => {
                      if (logoAsset) {
                        void adminBusinessesService.deleteMedia(logoAsset.id).catch(() => {});
                      }
                      setLogoAsset(null);
                    }}
                  />

                  <MediaUploadDropzone
                    label="Cover Banner"
                    hint="JPEG, PNG, or WebP · Max 5 MB"
                    aspectLabel="Recommended 16:9 (up to 1920px)"
                    currentAsset={coverAsset}
                    onUpload={(file, onProgress) =>
                      adminBusinessesService
                        .uploadMedia({ file, purpose: 'BUSINESS_COVER', onProgress })
                        .then((asset) => {
                          setCoverAsset(asset);
                          return asset;
                        })
                    }
                    onRemove={() => {
                      if (coverAsset) {
                        void adminBusinessesService.deleteMedia(coverAsset.id).catch(() => {});
                      }
                      setCoverAsset(null);
                    }}
                  />
                </div>

                <div className="space-y-3 border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      Brand Theme Palette
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_PRESETS.map((preset) => (
                        <Button
                          key={preset.name}
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setPrimaryColor(preset.primary);
                            setSecondaryColor(preset.secondary);
                            setAccentColor(preset.accent);
                          }}
                          className="h-7 px-2 text-xs"
                        >
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: preset.primary }}
                          />
                          {preset.name}
                        </Button>
                      ))}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="color-primary"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Primary Brand Color
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label="Primary color picker"
                          value={/^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : '#0F766E'}
                          onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                          className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-card p-1"
                        />
                        <Input
                          id="color-primary"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="color-secondary"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Secondary Color
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label="Secondary color picker"
                          value={
                            /^#[0-9A-Fa-f]{6}$/.test(secondaryColor) ? secondaryColor : '#141413'
                          }
                          onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
                          className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-card p-1"
                        />
                        <Input
                          id="color-secondary"
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value.toUpperCase())}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="color-accent"
                        className="text-xs font-medium text-muted-foreground"
                      >
                        Accent Color
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          aria-label="Accent color picker"
                          value={/^#[0-9A-Fa-f]{6}$/.test(accentColor) ? accentColor : '#D97706'}
                          onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                          className="h-10 w-12 cursor-pointer rounded-lg border border-input bg-card p-1"
                        />
                        <Input
                          id="color-accent"
                          value={accentColor}
                          onChange={(e) => setAccentColor(e.target.value.toUpperCase())}
                          className="font-mono text-xs"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 sm:max-w-xs">
                    <label
                      htmlFor="wiz-theme-mode"
                      className="text-xs font-medium text-muted-foreground"
                    >
                      Public Menu Appearance Mode
                    </label>
                    <Select
                      id="wiz-theme-mode"
                      value={appearanceMode}
                      onChange={(e) => setAppearanceMode(e.target.value as AppearanceMode)}
                    >
                      <option value="LIGHT">Light Storefront</option>
                      <option value="DARK">Dark Storefront</option>
                      <option value="SYSTEM">Follow Customer Device</option>
                    </Select>
                  </div>
                </div>
              </div>
            ) : null}

            {step === 4 ? (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setOwnerMode('create')}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      ownerMode === 'create'
                        ? 'border-primary bg-accent/40'
                        : 'border-border bg-card hover:bg-muted/40'
                    }`}
                  >
                    <UserPlus className="mt-0.5 h-5 w-5 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold">Create New Owner Account</p>
                      <p className="text-xs text-muted-foreground">
                        Provisions a `BUSINESS_OWNER` login with a secure one-time temporary
                        password.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setOwnerMode('existing')}
                    className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                      ownerMode === 'existing'
                        ? 'border-primary bg-accent/40'
                        : 'border-border bg-card hover:bg-muted/40'
                    }`}
                  >
                    <Users className="mt-0.5 h-5 w-5 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold">Assign Existing Owner</p>
                      <p className="text-xs text-muted-foreground">
                        Link this workspace to an owner who already manages other SnapScan
                        businesses.
                      </p>
                    </div>
                  </button>
                </div>

                {ownerMode === 'create' ? (
                  <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-2">
                    <div className="space-y-1.5 sm:col-span-2">
                      <label htmlFor="owner-name" className="text-sm font-medium">
                        Owner Full Name <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="owner-name"
                        placeholder="Meera Nair"
                        value={newOwnerName}
                        onChange={(e) => setNewOwnerName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="owner-email" className="text-sm font-medium">
                        Owner Login Email <span className="text-destructive">*</span>
                      </label>
                      <Input
                        id="owner-email"
                        type="email"
                        placeholder="meera@teastreet.in"
                        value={newOwnerEmail}
                        onChange={(e) => setNewOwnerEmail(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="owner-phone" className="text-sm font-medium">
                        Owner Phone (Optional)
                      </label>
                      <Input
                        id="owner-phone"
                        placeholder="+91 98765 43210"
                        value={newOwnerPhone}
                        onChange={(e) => setNewOwnerPhone(e.target.value)}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground sm:col-span-2">
                      A high-entropy temporary password will be generated on launch and shown once
                      for credential handover. The owner will be required to change it on first
                      login.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
                    <Input
                      placeholder="Search existing owners by name or email..."
                      value={ownerSearch}
                      onChange={(e) => setOwnerSearch(e.target.value)}
                    />
                    <div className="max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border bg-card">
                      {filteredOwners.length > 0 ? (
                        filteredOwners.map((owner) => {
                          const selected = owner.id === existingOwnerId;
                          return (
                            <button
                              key={owner.id}
                              type="button"
                              onClick={() => setExistingOwnerId(owner.id)}
                              className={`flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                                selected ? 'bg-accent/60' : 'hover:bg-muted/50'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">
                                  {owner.fullName}
                                </p>
                                <p className="truncate font-mono text-xs text-muted-foreground">
                                  {owner.email} · {owner.businesses.length} business(es)
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <UserStatusBadge status={owner.status} />
                                {selected ? (
                                  <CheckCircle2
                                    className="h-4 w-4 text-primary"
                                    aria-hidden="true"
                                  />
                                ) : null}
                              </div>
                            </button>
                          );
                        })
                      ) : (
                        <p className="p-4 text-center text-xs text-muted-foreground">
                          No existing business owners found matching &ldquo;{ownerSearch}&rdquo;.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : null}

            {step === 5 ? (
              <div className="space-y-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="wiz-slug" className="text-sm font-medium">
                      Public Business URL Slug <span className="text-destructive">*</span>
                    </label>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSlugManuallyEdited(false);
                        setSlug(slugifyBusinessName(name));
                      }}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      Regenerate from Name
                    </Button>
                  </div>

                  <div className="flex items-center rounded-lg border border-input bg-card shadow-xs focus-within:ring-2 focus-within:ring-ring">
                    <span className="border-r border-border bg-muted/50 px-3 py-2 font-mono text-xs text-muted-foreground">
                      {publicBaseOrigin}/b/
                    </span>
                    <input
                      id="wiz-slug"
                      value={slug}
                      onChange={(e) => {
                        setSlugManuallyEdited(true);
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                      }}
                      placeholder="your-business-slug"
                      className="h-10 flex-1 bg-transparent px-3 font-mono text-sm text-foreground focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {effectiveSlugState.checking ? (
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        Checking availability...
                      </span>
                    ) : effectiveSlugState.checkedSlug === trimmedSlugCandidate &&
                      effectiveSlugState.available === true ? (
                      <Badge variant="success">Available: /b/{slug}</Badge>
                    ) : effectiveSlugState.checkedSlug === trimmedSlugCandidate &&
                      effectiveSlugState.available === false ? (
                      <Badge variant="error">
                        {effectiveSlugState.reserved ? 'Reserved Slug' : 'Unavailable'}:{' '}
                        {effectiveSlugState.reason}
                      </Badge>
                    ) : null}
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs text-muted-foreground">
                  <p className="font-medium text-foreground">Important Slug Governance Rule</p>
                  <p className="mt-1 leading-relaxed">
                    You can rename the slug freely while a business stays in Draft. Once a business
                    is published, the slug locks to protect printed QR codes and customer bookmarks.
                  </p>
                </div>
              </div>
            ) : null}

            {step === 6 ? (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label htmlFor="wiz-init-status" className="text-sm font-medium">
                      Initial Operational Status
                    </label>
                    <Select
                      id="wiz-init-status"
                      value={initialStatus}
                      onChange={(e) => {
                        const next = e.target.value as 'ACTIVE' | 'INACTIVE';
                        setInitialStatus(next);
                        if (next === 'INACTIVE') {
                          setPublicationStatus('DRAFT');
                        }
                      }}
                    >
                      <option value="ACTIVE">ACTIVE — Owner can access immediately</option>
                      <option value="INACTIVE">INACTIVE — Provisioned silently</option>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="wiz-pub-status" className="text-sm font-medium">
                      Public Storefront Visibility
                    </label>
                    <Select
                      id="wiz-pub-status"
                      value={publicationStatus}
                      disabled={initialStatus === 'INACTIVE'}
                      onChange={(e) =>
                        setPublicationStatus(e.target.value as 'DRAFT' | 'PUBLISHED')
                      }
                    >
                      <option value="DRAFT">Save as Draft (Admin & Owner preview only)</option>
                      <option value="PUBLISHED">Publish Public Profile Live Immediately</option>
                    </Select>
                  </div>
                </div>

                <div className="space-y-3 rounded-xl border border-border bg-muted/25 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold">Onboarding Checklist Summary</h3>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setStep(1)}>
                      Edit Details
                    </Button>
                  </div>
                  <dl className="grid gap-2 text-xs sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Business Name</dt>
                      <dd className="font-medium text-foreground">{name}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Category</dt>
                      <dd className="font-medium text-foreground">
                        {selectedCategory?.name ?? '—'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Public URL</dt>
                      <dd className="font-mono font-medium text-primary">/b/{slug}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Location & Timezone</dt>
                      <dd className="font-medium text-foreground">
                        {city}, {stateName} · {timezone}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Assigned Owner</dt>
                      <dd className="font-medium text-foreground">
                        {ownerMode === 'create'
                          ? `${newOwnerName} (${newOwnerEmail}) — New Account`
                          : selectedExistingOwner
                            ? `${selectedExistingOwner.fullName} (${selectedExistingOwner.email}) — Existing`
                            : 'Not selected'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Brand Theme & Media</dt>
                      <dd className="font-medium text-foreground">
                        {appearanceMode} · {logoAsset ? 'Logo attached' : 'Monogram fallback'} ·{' '}
                        {coverAsset ? 'Cover attached' : 'Gradient cover'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            ) : null}

            {/* Footer Navigation */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={step === 1 || createBusinessMutation.isPending}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>

              {step < 6 ? (
                <Button type="button" onClick={handleNext}>
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={createBusinessMutation.isPending}
                  onClick={() => void handleSubmit()}
                >
                  {createBusinessMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                  )}
                  {createBusinessMutation.isPending
                    ? 'Creating Workspace...'
                    : 'Complete Onboarding'}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Sticky Live Storefront Preview */}
        <aside className={`${showMobilePreview ? 'block' : 'hidden xl:block'}`}>
          <div className="sticky top-22 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live Storefront Preview
              </span>
              <Badge variant={publicationStatus === 'PUBLISHED' ? 'success' : 'neutral'}>
                {publicationStatus === 'PUBLISHED' ? 'Will Publish Live' : 'Draft Preview'}
              </Badge>
            </div>
            <BusinessPreviewCard data={previewData} />
          </div>
        </aside>
      </div>

      <CredentialHandoverDialog
        payload={createdHandover}
        onClose={() => {
          const targetId = createdBusinessId;
          setCreatedHandover(null);
          if (targetId) {
            router.push(`/admin/businesses/${targetId}`);
          } else {
            router.push('/admin/businesses');
          }
        }}
      />
    </div>
  );
}
