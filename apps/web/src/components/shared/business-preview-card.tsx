import { Clock, Globe, Mail, MapPin, Phone } from 'lucide-react';
import type { AppearanceMode, BusinessHourDto } from '@snapscan/shared';
import { Badge } from '@/components/ui/badge';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import { WeeklyHoursDisplay } from './weekly-hours-display';

export interface PreviewBusinessData {
  name: string;
  slug: string;
  categoryName?: string | null;
  tagline?: string | null;
  description?: string | null;
  currency?: string;
  timezone?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  appearanceMode?: AppearanceMode;
  logoUrl?: string | null;
  coverUrl?: string | null;
  contact?: {
    email?: string | null;
    phone?: string | null;
    whatsappNumber?: string | null;
    websiteUrl?: string | null;
  };
  address?: {
    addressLine1?: string | null;
    addressLine2?: string | null;
    city?: string | null;
    state?: string | null;
    country?: string | null;
    postalCode?: string | null;
    googleMapsUrl?: string | null;
  } | null;
  hours?: ReadonlyArray<
    Pick<
      BusinessHourDto,
      'dayOfWeek' | 'openingTime' | 'closingTime' | 'closesNextDay' | 'isClosed' | 'sortOrder'
    >
  >;
}

export function BusinessPreviewCard({ data }: { data: PreviewBusinessData }) {
  const primaryColor = data.primaryColor || '#0F766E';
  const secondaryColor = data.secondaryColor || '#141413';
  const accentColor = data.accentColor || '#D97706';
  const isDarkPreview = data.appearanceMode === 'DARK';
  const logoSrc = resolveMediaAssetUrl(data.logoUrl);
  const coverSrc = resolveMediaAssetUrl(data.coverUrl);
  const initials = (data.name || 'S')
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <div
      className={`overflow-hidden rounded-2xl border shadow-[var(--shadow-md)] transition-colors ${
        isDarkPreview
          ? 'border-neutral-800 bg-[#111317] text-neutral-100'
          : 'border-border bg-card text-foreground'
      }`}
    >
      {/* Cover banner */}
      <div
        className="relative h-32 w-full overflow-hidden"
        style={{
          background: coverSrc
            ? undefined
            : `linear-gradient(135deg, ${primaryColor}, ${secondaryColor})`,
        }}
      >
        {coverSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverSrc}
            alt={`${data.name || 'Business'} cover`}
            className="h-full w-full object-cover"
          />
        ) : null}
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(to top, rgba(0,0,0,0.45), rgba(0,0,0,0.05))',
          }}
        />
      </div>

      {/* Storefront header */}
      <div className="relative px-5 pb-5">
        <div className="-mt-9 mb-3 flex items-end justify-between gap-3">
          <div
            className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white shadow-md"
            style={{ backgroundColor: logoSrc ? '#ffffff' : primaryColor }}
          >
            {logoSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logoSrc}
                alt={`${data.name || 'Business'} logo`}
                className="h-full w-full object-contain p-1"
              />
            ) : (
              <span className="text-lg font-bold text-white">{initials || 'SS'}</span>
            )}
          </div>
          {data.categoryName ? (
            <Badge
              variant="neutral"
              className={isDarkPreview ? 'border-neutral-700 bg-neutral-800 text-neutral-200' : ''}
            >
              {data.categoryName}
            </Badge>
          ) : null}
        </div>

        <h3 className="text-lg font-semibold tracking-tight">
          {data.name || 'Your Business Name'}
        </h3>
        {data.tagline ? (
          <p className="mt-0.5 text-xs font-medium" style={{ color: accentColor }}>
            {data.tagline}
          </p>
        ) : null}
        <p className="mt-1 font-mono text-[11px] opacity-70">/b/{data.slug || 'business-slug'}</p>

        {data.description ? (
          <p className="mt-3 text-xs leading-relaxed opacity-85">{data.description}</p>
        ) : null}

        {/* Primary accent bar */}
        <div className="mt-4 flex flex-wrap gap-2">
          <span
            className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-semibold text-white"
            style={{ backgroundColor: primaryColor }}
          >
            Menu Coming Soon
          </span>
          {data.currency ? (
            <span
              className={`inline-flex items-center rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                isDarkPreview
                  ? 'border-neutral-700 text-neutral-300'
                  : 'border-border text-muted-foreground'
              }`}
            >
              {data.currency}
            </span>
          ) : null}
        </div>

        {/* Contact & Address summary */}
        <div
          className={`mt-4 space-y-2 border-t pt-4 text-xs ${
            isDarkPreview ? 'border-neutral-800' : 'border-border'
          }`}
        >
          {data.address?.addressLine1 ? (
            <div className="flex items-start gap-2 opacity-85">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {[
                  data.address.addressLine1,
                  data.address.addressLine2,
                  data.address.city,
                  data.address.state,
                  data.address.postalCode,
                ]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </div>
          ) : null}
          {data.contact?.phone ? (
            <div className="flex items-center gap-2 opacity-85">
              <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{data.contact.phone}</span>
            </div>
          ) : null}
          {data.contact?.email ? (
            <div className="flex items-center gap-2 opacity-85">
              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{data.contact.email}</span>
            </div>
          ) : null}
          {data.contact?.websiteUrl ? (
            <div className="flex items-center gap-2 opacity-85">
              <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{data.contact.websiteUrl}</span>
            </div>
          ) : null}
        </div>

        {data.hours && data.hours.length > 0 ? (
          <div
            className={`mt-4 border-t pt-3 ${
              isDarkPreview ? 'border-neutral-800' : 'border-border'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Opening Hours {data.timezone ? `(${data.timezone})` : ''}</span>
            </div>
            <WeeklyHoursDisplay hours={data.hours} compact />
          </div>
        ) : null}
      </div>
    </div>
  );
}
