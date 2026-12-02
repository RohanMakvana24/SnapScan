import Link from 'next/link';
import { ArrowUpRight, BotMessageSquare, QrCode, ShieldCheck, Store } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DesignFoundationPreview } from '@/features/system-status/design-foundation-preview';
import { SystemStatusCard } from '@/features/system-status/system-status-card';

const PLANNED_SURFACES = [
  {
    href: '/admin',
    route: '/admin',
    title: 'Super Admin Panel',
    badge: 'Protected',
    icon: ShieldCheck,
    description:
      'Protected Super Admin console for platform security, sessions, and future business provisioning.',
  },
  {
    href: '/dashboard',
    route: '/dashboard',
    title: 'Business Owner Studio',
    badge: 'Protected',
    icon: BotMessageSquare,
    description:
      'Protected Business Owner workspace with account security, session control, and upcoming AI menu tools.',
  },
  {
    href: '/b/demo-cafe',
    route: '/b/[slug]',
    title: 'Public Business Page',
    badge: 'Public',
    icon: Store,
    description:
      'Unauthenticated mobile-first menu and social links experience reached by scanning a QR code.',
  },
] as const;

export default function HomePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-4 py-10 sm:px-6 sm:py-14">
      <section className="grid gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:items-end">
        <div className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground shadow-[var(--shadow-xs)]">
            <QrCode className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            <span>Phase 01 · Architecture & Design Foundation</span>
          </div>

          <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-foreground sm:text-5xl leading-[1.1]">
            One QR. Your Menu. Your Socials.
          </h1>

          <p className="max-w-xl text-base text-muted-foreground sm:text-lg leading-relaxed">
            SnapScan is an AI-powered digital menu and social media platform for cafes, restaurants,
            salons, and bakeries. This Phase 01 baseline establishes the monorepo, Express + MySQL
            API foundation, and light/dark UI design system.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild>
              <Link href="/login">
                Sign in to SnapScan
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link href="/dashboard">Open Owner Studio</Link>
            </Button>
          </div>
        </div>

        <Card className="bg-muted/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Phase 01 Boundary Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Frontend runtime</span>
              <span className="font-mono text-xs font-medium">Next.js App Router + TS</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">Backend runtime</span>
              <span className="font-mono text-xs font-medium">Express + Prisma + MySQL</span>
            </div>
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-muted-foreground">API endpoints active</span>
              <span className="font-mono text-xs font-medium">/health · /ready</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Business modules</span>
              <Badge variant="neutral">Deferred to Phase 02+</Badge>
            </div>
          </CardContent>
        </Card>
      </section>

      <SystemStatusCard />

      <section aria-labelledby="planned-surfaces-heading" className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2
              id="planned-surfaces-heading"
              className="text-xl font-semibold tracking-tight text-foreground"
            >
              Platform Route Skeleton
            </h2>
            <p className="text-sm text-muted-foreground">
              Scaffolded routes ready for upcoming phases with zero placeholder business data.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {PLANNED_SURFACES.map((surface) => {
            const Icon = surface.icon;
            return (
              <Card key={surface.route} className="flex flex-col justify-between">
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <Badge variant="neutral">{surface.badge}</Badge>
                  </div>
                  <CardTitle className="pt-2 text-base">{surface.title}</CardTitle>
                  <CardDescription>{surface.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between border-t border-border pt-4">
                  <code className="font-mono text-xs text-muted-foreground">{surface.route}</code>
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={surface.href}>
                      Open
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      <DesignFoundationPreview />
    </div>
  );
}
