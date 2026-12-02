import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  QrCode,
  Sparkles,
  Store,
} from 'lucide-react';
import type { PublicBusinessProfileDto } from '@snapscan/shared';
import { WeeklyHoursDisplay } from '@/components/shared/weekly-hours-display';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { publicEnv } from '@/config/env';
import { resolveMediaAssetUrl } from '@/lib/media-url';

export const dynamic = 'force-dynamic';

async function fetchPublicBusinessProfile(slug: string): Promise<PublicBusinessProfileDto | null> {
  const cleanSlug = slug.trim().toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
    return null;
  }

  try {
    const apiBase = publicEnv.NEXT_PUBLIC_API_URL.replace(/\/+$/, '');
    const res = await fetch(`${apiBase}/public/businesses/${encodeURIComponent(cleanSlug)}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return null;
    }
    const json = (await res.json()) as {
      success?: boolean;
      data?: { business?: PublicBusinessProfileDto };
    };
    return json.success && json.data?.business ? json.data.business : null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const business = await fetchPublicBusinessProfile(slug);

  if (!business) {
    return {
      title: 'Business Profile Unavailable — SnapScan',
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `${business.name} — SnapScan`,
    description:
      business.tagline || business.description || `Explore ${business.name} on SnapScan.`,
  };
}

export default async function PublicBusinessPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const business = await fetchPublicBusinessProfile(slug);

  if (!business) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-background px-4 py-16 text-center">
        <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-8 shadow-[var(--shadow-sm)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <Store className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">
            Business Profile Unavailable
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            This public page is either inactive, still being prepared in draft mode, or does not
            exist.
          </p>
          <Button variant="outline" asChild>
            <Link href="/">Return to SnapScan</Link>
          </Button>
        </div>
      </div>
    );
  }

  const primaryColor = business.branding?.primaryColor ?? '#0F766E';
  const secondaryColor = business.branding?.secondaryColor ?? '#141413';
  const accentColor = business.branding?.accentColor ?? '#D97706';
  const isDark = business.branding?.appearanceMode === 'DARK';
  const logoSrc = resolveMediaAssetUrl(business.branding?.logoUrl);
  const coverSrc = resolveMediaAssetUrl(business.branding?.coverUrl);
  const initials = business.name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');

  const whatsappDigits = business.contact.whatsappNumber?.replace(/\D/g, '') ?? '';

  return (
    <div
      className={
        isDark
          ? 'dark min-h-dvh bg-[#0c0d0f] text-[#f4f4f0]'
          : 'min-h-dvh bg-[#faf9f6] text-[#141413]'
      }
    >
      {/* Top minimal SnapScan bar */}
      <header className="border-b border-border/70 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Link
            href="/"
            className="flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>Powered by SnapScan</span>
          </Link>
          {business.category ? <Badge variant="neutral">{business.category.name}</Badge> : null}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 sm:py-10">
        <article
          className={`overflow-hidden rounded-3xl border shadow-[var(--shadow-md)] ${
            isDark ? 'border-neutral-800 bg-[#131519]' : 'border-border bg-white'
          }`}
        >
          {/* Hero Cover */}
          <div
            className="relative h-48 w-full sm:h-60"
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
                alt={`${business.name} storefront cover`}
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

          <div className="px-5 pb-8 sm:px-8">
            {/* Logo & Title */}
            <div className="-mt-12 mb-5 flex flex-wrap items-end justify-between gap-4">
              <div
                className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-4 border-white shadow-lg"
                style={{ backgroundColor: logoSrc ? '#ffffff' : primaryColor }}
              >
                {logoSrc ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoSrc}
                    alt={`${business.name} logo`}
                    className="h-full w-full object-contain p-1.5"
                  />
                ) : (
                  <span className="text-2xl font-bold text-white">{initials || 'SS'}</span>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {business.contact.phone ? (
                  <a
                    href={`tel:${business.contact.phone}`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    Call
                  </a>
                ) : null}
                {whatsappDigits.length >= 7 ? (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-xs font-semibold text-foreground hover:bg-muted"
                  >
                    WhatsApp
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{business.name}</h1>
              {business.tagline ? (
                <p className="text-sm font-semibold" style={{ color: accentColor }}>
                  {business.tagline}
                </p>
              ) : null}
              {business.description ? (
                <p className="pt-1 text-sm leading-relaxed text-muted-foreground">
                  {business.description}
                </p>
              ) : null}
            </div>

            {/* Upcoming Digital Menu Notice */}
            <section
              aria-label="Digital menu status"
              className="mt-6 rounded-2xl border border-dashed border-border bg-muted/30 p-5"
            >
              <div className="flex items-start gap-3">
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-semibold">Digital Menu Coming Soon</h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    This storefront is live on SnapScan. Interactive digital menus and social
                    highlights are being prepared for {business.name}.
                  </p>
                </div>
              </div>
            </section>

            {/* Details grid: Address, Contact, Opening Hours */}
            <div className="mt-8 grid gap-6 border-t border-border pt-6 md:grid-cols-2">
              <div className="space-y-5">
                {business.address ? (
                  <section aria-labelledby="public-location-heading" className="space-y-2">
                    <h2
                      id="public-location-heading"
                      className="flex items-center gap-2 text-sm font-semibold"
                    >
                      <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                      Location
                    </h2>
                    <div className="text-sm leading-relaxed text-muted-foreground">
                      <p className="font-medium text-foreground">{business.address.addressLine1}</p>
                      {business.address.addressLine2 ? (
                        <p>{business.address.addressLine2}</p>
                      ) : null}
                      <p>
                        {business.address.city}, {business.address.state}{' '}
                        {business.address.postalCode}
                      </p>
                      <p>{business.address.country}</p>
                      {business.address.googleMapsUrl ? (
                        <a
                          href={business.address.googleMapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-2 inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                          style={{ color: primaryColor }}
                        >
                          Open Directions in Google Maps
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                  </section>
                ) : null}

                <section aria-labelledby="public-contact-heading" className="space-y-2">
                  <h2 id="public-contact-heading" className="text-sm font-semibold">
                    Contact & Links
                  </h2>
                  <ul className="space-y-2 text-sm text-muted-foreground">
                    {business.contact.phone ? (
                      <li className="flex items-center gap-2">
                        <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <a href={`tel:${business.contact.phone}`} className="hover:underline">
                          {business.contact.phone}
                        </a>
                      </li>
                    ) : null}
                    {business.contact.email ? (
                      <li className="flex items-center gap-2">
                        <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <a href={`mailto:${business.contact.email}`} className="hover:underline">
                          {business.contact.email}
                        </a>
                      </li>
                    ) : null}
                    {business.contact.websiteUrl ? (
                      <li className="flex items-center gap-2">
                        <Globe className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                        <a
                          href={business.contact.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="truncate hover:underline"
                        >
                          {business.contact.websiteUrl}
                        </a>
                      </li>
                    ) : null}
                  </ul>
                </section>
              </div>

              <section aria-labelledby="public-hours-heading" className="space-y-2">
                <h2
                  id="public-hours-heading"
                  className="flex items-center gap-2 text-sm font-semibold"
                >
                  <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                  Opening Hours
                </h2>
                <p className="text-xs text-muted-foreground">Timezone: {business.timezone}</p>
                <div className="rounded-xl border border-border bg-muted/20 px-4 py-2">
                  <WeeklyHoursDisplay hours={business.hours} />
                </div>
              </section>
            </div>
          </div>
        </article>
      </main>
    </div>
  );
}
