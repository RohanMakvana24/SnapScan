'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import {
  Building2,
  History,
  KeyRound,
  LogOut,
  Menu,
  MessageSquarePlus,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Settings,
  Share2,
  UserCog,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { OwnerBusinessSummaryDto } from '@snapscan/shared';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Select } from '@/components/ui/select';
import { useAuth, useLogoutAllMutation, useLogoutMutation } from '@/features/auth/hooks/use-auth';
import { cn } from '@/lib/utils';

export type OwnerNavSection =
  'business-settings' | 'new-chat' | 'chat-history' | 'menu' | 'social' | 'qr' | 'account-settings';

interface OwnerNavItem {
  id: OwnerNavSection;
  label: string;
  icon: typeof MessageSquarePlus;
  href?: string;
  planned?: string;
}

const OWNER_NAV_ITEMS: OwnerNavItem[] = [
  { id: 'business-settings', label: 'Business Profile', icon: Building2, href: '/dashboard' },
  { id: 'new-chat', label: 'AI Studio', icon: MessageSquarePlus, planned: 'Phase 07' },
  { id: 'chat-history', label: 'Chat History', icon: History, planned: 'Phase 07' },
  { id: 'menu', label: 'My Menu', icon: UtensilsCrossed, href: '/dashboard/menu' },
  { id: 'social', label: 'Social Media', icon: Share2, href: '/dashboard/social-media' },
  { id: 'qr', label: 'My QR Code', icon: QrCode, planned: 'Phase 06' },
  { id: 'account-settings', label: 'Account Settings', icon: UserCog, href: '/dashboard' },
];

export function OwnerShell({
  activeSection,
  onSelectSection,
  businesses,
  selectedBusinessId,
  onSelectBusiness,
  children,
}: {
  activeSection: OwnerNavSection;
  onSelectSection?: (section: OwnerNavSection) => void;
  businesses?: OwnerBusinessSummaryDto[];
  selectedBusinessId?: string | null;
  onSelectBusiness?: (businessId: string) => void;
  children: ReactNode;
}) {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();
  const logoutAllMutation = useLogoutAllMutation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderSwitcher = (isCollapsed: boolean) => {
    if (isCollapsed || !businesses || businesses.length === 0 || !onSelectBusiness) {
      return null;
    }
    return (
      <div className="border-b border-border px-3 py-3">
        <label
          htmlFor="owner-business-switcher"
          className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
        >
          Workspace
        </label>
        <Select
          id="owner-business-switcher"
          aria-label="Switch active business workspace"
          value={selectedBusinessId ?? ''}
          onChange={(e) => onSelectBusiness(e.target.value)}
          className="h-9 text-xs"
        >
          {businesses.map((biz) => (
            <option key={biz.id} value={biz.id}>
              {biz.name} ({biz.status})
            </option>
          ))}
        </Select>
      </div>
    );
  };

  const renderNav = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav aria-label="Owner Studio navigation" className="flex-1 space-y-1 p-2.5">
      {OWNER_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = activeSection === item.id;
        const navClass = cn(
          'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors',
          active
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          isCollapsed ? 'justify-center px-2' : '',
        );
        const navInner = (
          <>
            <span className="flex items-center gap-2.5 truncate">
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!isCollapsed ? <span className="truncate">{item.label}</span> : null}
            </span>
            {!isCollapsed && item.planned ? (
              <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                {item.planned}
              </span>
            ) : null}
          </>
        );

        const useLink =
          Boolean(item.href) && (item.id === 'menu' || item.id === 'social' || !onSelectSection);

        if (useLink && item.href) {
          return (
            <Link
              key={item.id}
              href={item.href}
              onClick={() => onNavigate?.()}
              aria-current={active ? 'page' : undefined}
              className={navClass}
            >
              {navInner}
            </Link>
          );
        }

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectSection?.(item.id);
              onNavigate?.();
            }}
            aria-current={active ? 'page' : undefined}
            className={navClass}
          >
            {navInner}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-border bg-card transition-[width] duration-150 md:flex',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border px-3">
          {!collapsed ? (
            <Link
              href="/dashboard"
              className="flex items-center gap-2 font-semibold tracking-tight"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm">SnapScan Studio</span>
            </Link>
          ) : (
            <span className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
          {!collapsed ? (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Collapse sidebar"
              onClick={() => setCollapsed(true)}
            >
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>

        {collapsed ? (
          <div className="flex justify-center border-b border-border py-2">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Expand sidebar"
              onClick={() => setCollapsed(false)}
            >
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : null}

        {renderSwitcher(collapsed)}
        {renderNav(collapsed)}

        {!collapsed ? (
          <div className="border-t border-border p-3 text-xs text-muted-foreground">
            <p className="truncate font-medium text-foreground">{user?.fullName}</p>
            <p className="truncate">{user?.email}</p>
          </div>
        ) : null}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex w-72 max-w-[80dvw] flex-col border-r border-border bg-card shadow-[var(--shadow-md)]">
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <span className="flex items-center gap-2 text-sm font-semibold">
                <QrCode className="h-4 w-4 text-primary" aria-hidden="true" />
                SnapScan Studio
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            {renderSwitcher(false)}
            {renderNav(false, () => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="md:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </Button>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold sm:text-base">Business Owner Panel</span>
              <Badge variant="neutral">OWNER</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {user?.fullName?.slice(0, 1).toUpperCase() ?? 'O'}
                  </span>
                  <span className="hidden max-w-36 truncate sm:inline">
                    {user?.fullName ?? 'Account'}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60">
                <DropdownMenuLabel className="space-y-0.5">
                  <p className="truncate text-sm font-medium text-foreground">{user?.fullName}</p>
                  <p className="truncate text-xs font-normal text-muted-foreground">
                    {user?.email}
                  </p>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {onSelectSection ? (
                  <DropdownMenuItem onClick={() => onSelectSection('account-settings')}>
                    <Settings className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Account Settings
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem asChild>
                    <Link href="/dashboard">
                      <Settings className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Business Dashboard
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild>
                  <Link href="/change-password">
                    <KeyRound className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Change Password
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  disabled={logoutMutation.isPending}
                  onClick={() => logoutMutation.mutate()}
                >
                  <LogOut className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                  Sign out
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={logoutAllMutation.isPending}
                  onClick={() => logoutAllMutation.mutate()}
                >
                  <LogOut className="h-4 w-4 text-destructive" aria-hidden="true" />
                  Sign out all devices
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
