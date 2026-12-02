import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowLeft, Layers } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface PhasePlaceholderProps {
  route: string;
  title: string;
  description: string;
  plannedPhase: string;
  plannedCapabilities: string[];
  icon?: ReactNode;
  contextDetail?: string;
}

export function PhasePlaceholder({
  route,
  title,
  description,
  plannedPhase,
  plannedCapabilities,
  icon,
  contextDetail,
}: PhasePlaceholderProps) {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-12 sm:px-6 sm:py-16">
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to overview
          </Link>
        </Button>
        <Badge variant="warning">{plannedPhase}</Badge>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              {icon ?? <Layers className="h-5 w-5" aria-hidden="true" />}
            </div>
            <div>
              <p className="font-mono text-xs text-muted-foreground">{route}</p>
              <CardTitle className="mt-0.5 text-2xl">{title}</CardTitle>
            </div>
          </div>
          <CardDescription className="text-base">{description}</CardDescription>
          {contextDetail ? (
            <div className="rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 font-mono text-xs text-foreground">
              {contextDetail}
            </div>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Planned scope (not yet implemented in Phase 01)
            </p>
            <ul className="mt-3 space-y-2 text-sm text-secondary-foreground">
              {plannedCapabilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Phase 01 boundary: No authentication flows, tenant records, or business mutations are
            active on this route.
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
