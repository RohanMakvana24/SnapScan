'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import {
  BarChart3,
  Building2,
  CreditCard,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  QrCode,
  Settings,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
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
import { useAuth, useLogoutAllMutation, useLogoutMutation } from '@/features/auth/hooks/use-auth';
import { cn } from '@/lib/utils';

export type AdminNavSection =
  'overview' | 'businesses' | 'owners' | 'subscriptions' | 'qr-codes' | 'analytics' | 'settings';

interface AdminNavItem {
  id: AdminNavSection;
  label: string;
  href?: string;
  icon: typeof LayoutDashboard;
  planned?: string;
}

const ADMIN_NAV_ITEMS: AdminNavItem[] = [
  { id: 'overview', label: 'Overview', href: '/admin', icon: LayoutDashboard },
  { id: 'businesses', label: 'Businesses', href: '/admin/businesses', icon: Building2 },
  { id: 'owners', label: 'Business Owners', href: '/admin/owners', icon: Users },
  {
    id: 'subscriptions',
    label: 'Subscriptions',
    href: '/admin?section=subscriptions',
    icon: CreditCard,
    planned: 'Phase 04',
  },
  {
    id: 'qr-codes',
    label: 'QR Codes',
    href: '/admin?section=qr-codes',
    icon: QrCode,
    planned: 'Soon',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    href: '/admin?section=analytics',
    icon: BarChart3,
    planned: 'Future',
  },
  { id: 'settings', label: 'Settings', href: '/admin?section=settings', icon: Settings },
];

export function AdminShell({
  activeSection,
  onSelectSection,
  children,
}: {
  activeSection?: AdminNavSection;
  onSelectSection?: (section: AdminNavSection) => void;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();
  const logoutAllMutation = useLogoutAllMutation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const resolvedActive: AdminNavSection =
    activeSection ??
    (pathname.startsWith('/admin/businesses')
      ? 'businesses'
      : pathname.startsWith('/admin/owners')
        ? 'owners'
        : 'overview');

  const renderNavList = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav aria-label="Super Admin navigation" className="flex-1 space-y-1 p-2.5">
      {ADMIN_NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = resolvedActive === item.id;
        const classes = cn(
          'flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer',
          active
            ? 'bg-accent text-accent-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
          isCollapsed ? 'justify-center px-2' : '',
        );

        const content = (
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

        if (onSelectSection && pathname === '/admin' && item.planned) {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onNavigate?.();
              }}
              aria-current={active ? 'page' : undefined}
              className={classes}
            >
              {content}
            </button>
          );
        }

        return (
          <Link
            key={item.id}
            href={item.href ?? '/admin'}
            onClick={() => {
              if (onSelectSection && pathname === '/admin') {
                onSelectSection(item.id);
              }
              onNavigate?.();
            }}
            aria-current={active ? 'page' : undefined}
            className={classes}
          >
            {content}
          </Link>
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
            <Link href="/admin" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <QrCode className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-sm">SnapScan Admin</span>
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

        {renderNavList(collapsed)}

        <div className="border-t border-border p-3">
          {!collapsed ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
              <span>Multi-Tenant Governance</span>
            </div>
          ) : (
            <ShieldCheck className="mx-auto h-4 w-4 text-primary" aria-hidden="true" />
          )}
        </div>
      </aside>

      {/* Mobile navigation drawer */}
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
                SnapScan Admin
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
            {renderNavList(false, () => setMobileOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main area */}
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
              <span className="text-sm font-semibold sm:text-base">Super Admin Console</span>
              <Badge variant="default">SUPER_ADMIN</Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {user?.fullName?.slice(0, 1).toUpperCase() ?? 'A'}
                  </span>
                  <span className="hidden max-w-36 truncate sm:inline">
                    {user?.fullName ?? 'Admin'}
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
                <DropdownMenuItem asChild>
                  <Link href="/admin?section=settings">
                    <Settings className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    Account & Sessions
                  </Link>
                </DropdownMenuItem>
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
