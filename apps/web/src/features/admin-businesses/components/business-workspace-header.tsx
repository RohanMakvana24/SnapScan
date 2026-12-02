'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  Activity,
  ArrowLeft,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  FolderTree,
  LayoutDashboard,
  ListOrdered,
  Lock,
  Palette,
  Settings,
  Share2,
  SlidersHorizontal,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type { AdminBusinessDetailDto } from '@snapscan/shared';
import { BusinessStatusBadge, PublicationStatusBadge } from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type BusinessWorkspaceSection =
  | 'overview'
  | 'menu'
  | 'social-media'
  | 'branding'
  | 'hours'
  | 'owners'
  | 'settings'
  | 'activity'
  | 'preview';

export type MenuSubSection = 'builder' | 'categories' | 'items' | 'settings' | 'preview';

export function BusinessWorkspaceHeader({
  business,
  activeSection,
  menuSubSection,
  onSelectDetailTab,
  actions,
}: {
  business: Pick<
    AdminBusinessDetailDto,
    | 'id'
    | 'name'
    | 'slug'
    | 'currency'
    | 'timezone'
    | 'status'
    | 'publicationStatus'
    | 'publishedAt'
    | 'archivedAt'
    | 'category'
    | 'members'
    | 'recentAuditLogs'
  >;
  activeSection: BusinessWorkspaceSection;
  menuSubSection?: MenuSubSection;
  onSelectDetailTab?: (
    tab: 'overview' | 'branding' | 'hours' | 'owners' | 'activity' | 'preview',
  ) => void;
  actions?: ReactNode;
}) {
  const isArchived = Boolean(business.archivedAt);
  const isPublicLive =
    business.status === 'ACTIVE' && business.publicationStatus === 'PUBLISHED' && !isArchived;

  const navItems: Array<{
    id: BusinessWorkspaceSection;
    label: string;
    icon: typeof LayoutDashboard;
    href: string;
    count?: number;
    detailTab?: 'overview' | 'branding' | 'hours' | 'owners' | 'activity';
  }> = [
    {
      id: 'overview',
      label: 'Overview',
      icon: LayoutDashboard,
      href: `/admin/businesses/${business.id}?tab=overview`,
      detailTab: 'overview',
    },
    {
      id: 'menu',
      label: 'Menu',
      icon: UtensilsCrossed,
      href: `/admin/businesses/${business.id}/menu`,
    },
    {
      id: 'social-media',
      label: 'Social Media',
      icon: Share2,
      href: `/admin/businesses/${business.id}/social-media`,
    },
    {
      id: 'branding',
      label: 'Branding',
      icon: Palette,
      href: `/admin/businesses/${business.id}?tab=branding`,
      detailTab: 'branding',
    },
    {
      id: 'hours',
      label: 'Business Hours',
      icon: Clock,
      href: `/admin/businesses/${business.id}?tab=hours`,
      detailTab: 'hours',
    },
    {
      id: 'owners',
      label: 'Owners',
      icon: Users,
      href: `/admin/businesses/${business.id}?tab=owners`,
      count: business.members.length,
      detailTab: 'owners',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      href: `/admin/businesses/${business.id}/menu/settings`,
    },
    {
      id: 'activity',
      label: 'Activity',
      icon: Activity,
      href: `/admin/businesses/${business.id}?tab=activity`,
      count: business.recentAuditLogs.length,
      detailTab: 'activity',
    },
  ];

  const menuSubNav: Array<{
    id: MenuSubSection;
    label: string;
    icon: typeof UtensilsCrossed;
    href: string;
  }> = [
    {
      id: 'builder',
      label: 'Menu Builder',
      icon: UtensilsCrossed,
      href: `/admin/businesses/${business.id}/menu`,
    },
    {
      id: 'categories',
      label: 'Categories',
      icon: FolderTree,
      href: `/admin/businesses/${business.id}/menu/categories`,
    },
    {
      id: 'items',
      label: 'All Items',
      icon: ListOrdered,
      href: `/admin/businesses/${business.id}/menu/items`,
    },
    {
      id: 'settings',
      label: 'Menu Settings',
      icon: SlidersHorizontal,
      href: `/admin/businesses/${business.id}/menu/settings`,
    },
    {
      id: 'preview',
      label: 'Menu Preview',
      icon: Eye,
      href: `/admin/businesses/${business.id}/menu/preview`,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/admin/businesses">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Businesses
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight">{business.name}</h1>
            <BusinessStatusBadge status={business.status} archivedAt={business.archivedAt} />
            <PublicationStatusBadge status={business.publicationStatus} />
            {business.publishedAt ? (
              <span
                title="Public URL slug locks once published"
                className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-0.5 text-xs text-muted-foreground"
              >
                <Lock className="h-3 w-3" aria-hidden="true" />
                Slug Locked
              </span>
            ) : null}
          </div>
          <p className="font-mono text-xs text-muted-foreground">
            /b/{business.slug} · {business.category?.name ?? 'Uncategorized'} · {business.timezone}{' '}
            · {business.currency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPublicLive ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/b/${business.slug}`} target="_blank" rel="noreferrer">
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                View Live Page
              </Link>
            </Button>
          ) : null}

          {!isArchived ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/admin/businesses/${business.id}/edit`}>
                <Edit3 className="h-4 w-4" aria-hidden="true" />
                Edit Info
              </Link>
            </Button>
          ) : null}

          {actions}
        </div>
      </div>

      {/* Main Business Workspace Tabs/Links */}
      <nav
        aria-label="Business workspace navigation"
        className="flex items-center gap-1 overflow-x-auto border-b border-border pb-px"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeSection === item.id ||
            (activeSection === 'settings' && item.id === 'settings') ||
            (activeSection === 'preview' && item.id === 'overview');

          const className = cn(
            'relative inline-flex shrink-0 cursor-pointer items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors',
            isActive
              ? 'border-primary font-semibold text-foreground'
              : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
          );

          const inner = (
            <>
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {typeof item.count === 'number' ? (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums',
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {item.count}
                </span>
              ) : null}
            </>
          );

          if (onSelectDetailTab && item.detailTab) {
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectDetailTab(item.detailTab!)}
                className={className}
              >
                {inner}
              </button>
            );
          }

          return (
            <Link
              key={item.id}
              href={item.href}
              aria-current={isActive ? 'page' : undefined}
              className={className}
            >
              {inner}
            </Link>
          );
        })}
      </nav>

      {/* Secondary Sub-navigation inside Menu Management pages */}
      {menuSubSection ? (
        <nav
          aria-label="Menu management sub-sections"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-muted/30 p-1.5"
        >
          {menuSubNav.map((sub) => {
            const Icon = sub.icon;
            const active = menuSubSection === sub.id;
            return (
              <Link
                key={sub.id}
                href={sub.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                  active
                    ? 'bg-background text-foreground shadow-xs border border-border'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {sub.label}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
