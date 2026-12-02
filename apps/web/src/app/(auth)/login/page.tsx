import type { Metadata } from 'next';
import Link from 'next/link';
import { QrCode, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { LoginForm } from '@/features/auth/components/login-form';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="relative flex min-h-dvh flex-col justify-between bg-background px-4 py-6 sm:px-6">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[var(--shadow-xs)]">
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="text-base">SnapScan</span>
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-md flex-col justify-center py-10">
        <Card className="border-[var(--border-strong)] shadow-[var(--shadow-md)]">
          <CardHeader className="space-y-2 pb-4">
            <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-border bg-muted/60 px-2.5 py-1 text-xs font-medium text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span>Managed Workspace Access</span>
            </div>
            <CardTitle className="text-2xl tracking-tight">Sign in to SnapScan</CardTitle>
            <CardDescription>One QR. Your Menu. Your Socials.</CardDescription>
          </CardHeader>

          <CardContent className="space-y-6">
            <LoginForm nextPath={next ?? null} />

            <p className="border-t border-border pt-4 text-xs text-muted-foreground leading-relaxed">
              Business owner accounts are provisioned by your SnapScan administrator. Contact your
              account manager if you need access or a password reset.
            </p>
          </CardContent>
        </Card>
      </main>

      <footer className="mx-auto flex w-full max-w-5xl items-center justify-between text-xs text-muted-foreground">
        <span>SnapScan Platform</span>
        <Link href="/" className="hover:text-foreground">
          Back to overview
        </Link>
      </footer>
    </div>
  );
}
