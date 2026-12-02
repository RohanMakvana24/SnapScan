'use client';

import { useState } from 'react';
import { ImageIcon, Monitor, Smartphone, Star } from 'lucide-react';
import {
  formatMoneyDisplay,
  type AdminBusinessDetailDto,
  type AppearanceMode,
  type BusinessMenuBundleDto,
} from '@snapscan/shared';
import {
  AvailabilityBadge,
  DietaryIndicator,
  SocialPlatformBadge,
} from '@/components/shared/menu-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { resolveMediaAssetUrl } from '@/lib/media-url';
import { cn } from '@/lib/utils';
import { useAdminMenuBundleQuery } from '../hooks/use-menu-management';

export function MenuPreviewSurface({
  businessName,
  tagline,
  currency,
  logoUrl,
  coverUrl,
  primaryColor,
  appearanceMode,
  bundle,
  device = 'mobile',
}: {
  businessName: string;
  tagline?: string | null;
  currency: string;
  logoUrl?: string | null;
  coverUrl?: string | null;
  primaryColor?: string;
  appearanceMode?: AppearanceMode;
  bundle: BusinessMenuBundleDto;
  device?: 'mobile' | 'desktop';
}) {
  const { settings, categories, items, socialLinks } = bundle;

  const visibleCategories = categories.filter((c) => c.isActive && !c.archivedAt);
  const visibleCategoryIds = new Set(visibleCategories.map((c) => c.id));

  const visibleItems = items.filter((item) => {
    if (!item.isActive || item.archivedAt) return false;
    if (!visibleCategoryIds.has(item.categoryId)) return false;
    if (item.availabilityStatus === 'TEMPORARILY_UNAVAILABLE') return false;
    if (!settings.showUnavailableItems && item.availabilityStatus === 'OUT_OF_STOCK') {
      return false;
    }
    return true;
  });

  const featuredItems = settings.showFeaturedItems ? visibleItems.filter((i) => i.isFeatured) : [];
  const activeSocials = settings.showSocialLinks ? socialLinks.filter((link) => link.isActive) : [];

  const resolvedCover = resolveMediaAssetUrl(coverUrl);
  const resolvedLogo = resolveMediaAssetUrl(logoUrl);
  const isDark = appearanceMode === 'DARK';
  const brandPrimary = primaryColor || '#0F766E';

  return (
    <div
      className={cn(
        'mx-auto overflow-hidden rounded-2xl border shadow-lg transition-all',
        device === 'mobile' ? 'max-w-[400px]' : 'w-full',
        isDark
          ? 'border-zinc-800 bg-zinc-950 text-zinc-100'
          : 'border-border bg-white text-zinc-900',
      )}
    >
      {/* Hero Banner */}
      <div className="relative h-36 w-full bg-zinc-900">
        {resolvedCover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedCover}
            alt={businessName}
            className="h-full w-full object-cover opacity-85"
          />
        ) : (
          <div className="h-full w-full" style={{ backgroundColor: brandPrimary }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="absolute bottom-3 left-4 right-4 flex items-end gap-3 text-white">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-white/80 bg-white text-zinc-900 shadow-sm">
            {resolvedLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={resolvedLogo} alt={businessName} className="h-full w-full object-cover" />
            ) : (
              <span className="text-sm font-bold">{businessName.slice(0, 2).toUpperCase()}</span>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold">{businessName}</h3>
            {tagline ? <p className="truncate text-xs text-white/80">{tagline}</p> : null}
          </div>
        </div>
      </div>

      {/* Social Links Strip */}
      {activeSocials.length > 0 ? (
        <div
          className={cn(
            'flex flex-wrap items-center gap-1.5 border-b px-4 py-2.5',
            isDark ? 'border-zinc-800 bg-zinc-900/50' : 'border-zinc-200 bg-zinc-50',
          )}
        >
          {activeSocials.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-opacity hover:opacity-80',
                isDark ? 'border-zinc-700 bg-zinc-900' : 'border-zinc-200 bg-white',
              )}
            >
              <SocialPlatformBadge platform={link.platform} />
              <span>{link.label}</span>
            </a>
          ))}
        </div>
      ) : null}

      <div className="space-y-5 p-4">
        {/* Featured Row */}
        {featuredItems.length > 0 ? (
          <section className="space-y-2">
            <div className="flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
              <h4 className="text-xs font-bold uppercase tracking-wider">Featured Specials</h4>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {featuredItems.slice(0, 4).map((item) => {
                const img = settings.showProductImages
                  ? resolveMediaAssetUrl(item.imageAsset?.url)
                  : null;
                return (
                  <div
                    key={item.id}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl border p-2.5',
                      isDark ? 'border-zinc-800 bg-zinc-900/70' : 'border-zinc-200 bg-zinc-50/70',
                    )}
                  >
                    {settings.showProductImages ? (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-200/60">
                        {img ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={img} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                        )}
                      </div>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        {settings.showDietaryIndicators ? (
                          <DietaryIndicator dietaryType={item.dietaryType} />
                        ) : null}
                        <p className="truncate text-xs font-semibold">{item.name}</p>
                      </div>
                      <p className="text-xs font-bold tabular-nums" style={{ color: brandPrimary }}>
                        {item.pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                        {formatMoneyDisplay(item.basePrice, currency)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {/* Category Sections */}
        {visibleCategories.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            No active categories are visible under current menu settings.
          </p>
        ) : (
          visibleCategories.map((category) => {
            const catItems = visibleItems.filter((item) => item.categoryId === category.id);
            if (catItems.length === 0) return null;

            return (
              <section key={category.id} className="space-y-2.5">
                <div className="border-b pb-1.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold">{category.name}</h4>
                    <Badge variant="neutral" className="text-[10px] tabular-nums">
                      {catItems.length}
                    </Badge>
                  </div>
                  {settings.showDescriptions && category.description ? (
                    <p className="mt-0.5 text-[11px] opacity-75">{category.description}</p>
                  ) : null}
                </div>

                <div
                  className={cn(
                    settings.defaultMenuView === 'GRID' && device === 'desktop'
                      ? 'grid gap-3 sm:grid-cols-2'
                      : 'space-y-2.5',
                  )}
                >
                  {catItems.map((item) => {
                    const img = settings.showProductImages
                      ? resolveMediaAssetUrl(item.imageAsset?.url)
                      : null;
                    const activeVariants = item.variants.filter((v) => v.isActive);
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          'flex gap-3 rounded-xl border p-3',
                          isDark ? 'border-zinc-800 bg-zinc-900/40' : 'border-zinc-200 bg-white',
                        )}
                      >
                        {settings.showProductImages ? (
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-zinc-200/50">
                            {img ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={img}
                                alt={item.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="h-4 w-4 text-zinc-400" aria-hidden="true" />
                            )}
                          </div>
                        ) : null}

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-1.5">
                              {settings.showDietaryIndicators ? (
                                <DietaryIndicator dietaryType={item.dietaryType} />
                              ) : null}
                              <h5 className="truncate text-xs font-semibold">{item.name}</h5>
                            </div>
                            {item.availabilityStatus === 'OUT_OF_STOCK' ? (
                              <AvailabilityBadge status="OUT_OF_STOCK" />
                            ) : null}
                          </div>

                          {settings.showDescriptions && item.description ? (
                            <p className="line-clamp-2 text-[11px] opacity-75">
                              {item.description}
                            </p>
                          ) : null}

                          <div className="flex flex-wrap items-baseline gap-1.5 pt-0.5">
                            <span className="text-xs font-bold tabular-nums">
                              {item.pricingType === 'VARIANT_BASED' ? 'From ' : ''}
                              {formatMoneyDisplay(item.basePrice, currency)}
                            </span>
                            {item.compareAtPrice ? (
                              <span className="text-[11px] line-through opacity-55 tabular-nums">
                                {formatMoneyDisplay(item.compareAtPrice, currency)}
                              </span>
                            ) : null}
                            {item.unitLabel ? (
                              <span className="text-[10px] opacity-70">/ {item.unitLabel}</span>
                            ) : null}
                          </div>

                          {item.pricingType === 'VARIANT_BASED' && activeVariants.length > 0 ? (
                            <div className="flex flex-wrap gap-1 pt-1">
                              {activeVariants.map((variant) => (
                                <span
                                  key={variant.id}
                                  className={cn(
                                    'rounded border px-1.5 py-0.5 text-[10px] tabular-nums',
                                    isDark
                                      ? 'border-zinc-700 bg-zinc-900'
                                      : 'border-zinc-200 bg-zinc-50',
                                  )}
                                >
                                  {variant.name}: {formatMoneyDisplay(variant.price, currency)}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}

export function MenuPreviewWorkspace({ business }: { business: AdminBusinessDetailDto }) {
  const [device, setDevice] = useState<'mobile' | 'desktop'>('mobile');
  const bundleQuery = useAdminMenuBundleQuery(business.id);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-lg">Menu Preview</CardTitle>
            <CardDescription>
              Live simulation applying your current Menu Settings, active categories, pricing, and
              social links.
            </CardDescription>
          </div>
          <div className="flex items-center gap-1 rounded-lg border border-border bg-muted/30 p-0.5">
            <Button
              type="button"
              size="sm"
              variant={device === 'mobile' ? 'secondary' : 'ghost'}
              onClick={() => setDevice('mobile')}
            >
              <Smartphone className="h-4 w-4" aria-hidden="true" />
              Mobile
            </Button>
            <Button
              type="button"
              size="sm"
              variant={device === 'desktop' ? 'secondary' : 'ghost'}
              onClick={() => setDevice('desktop')}
            >
              <Monitor className="h-4 w-4" aria-hidden="true" />
              Desktop
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {bundleQuery.isLoading || !bundleQuery.data ? (
            <Skeleton className="mx-auto h-[500px] max-w-md rounded-2xl" />
          ) : (
            <MenuPreviewSurface
              businessName={business.name}
              tagline={business.tagline}
              currency={business.currency}
              logoUrl={business.branding?.logoUrl}
              coverUrl={business.branding?.coverUrl}
              primaryColor={business.branding?.primaryColor}
              bundle={bundleQuery.data}
              device={device}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
