'use client';

import Link from 'next/link';
import { LogOut, QrCode, ShieldAlert } from 'lucide-react';
import { ThemeToggle } from '@/components/shared/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ChangePasswordForm } from '@/features/auth/components/change-password-form';
import { ProtectedRouteGuard } from '@/features/auth/components/protected-route-guard';
import { useAuth, useLogoutMutation } from '@/features/auth/hooks/use-auth';
import { getDefaultRouteForUser } from '@/features/auth/utils/redirect';

function ChangePasswordView() {
  const { user } = useAuth();
  const logoutMutation = useLogoutMutation();

  return (
    <div className="flex min-h-dvh flex-col justify-between bg-background px-4 py-6 sm:px-6">
      <header className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5 font-semibold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <QrCode className="h-4 w-4" aria-hidden="true" />
          </span>
          <span>SnapScan</span>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button
            variant="outline"
            size="sm"
            disabled={logoutMutation.isPending}
            onClick={() => logoutMutation.mutate()}
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md py-10">
        <Card className="border-[var(--border-strong)] shadow-[var(--shadow-md)]">
          <CardHeader className="space-y-2">
            {user?.mustChangePassword ? (
              <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[var(--status-warning)]/30 bg-[var(--status-warning-bg)] px-2.5 py-1 text-xs font-medium text-[var(--status-warning)]">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Action required before continuing</span>
              </div>
            ) : null}
            <CardTitle className="text-2xl">Update your password</CardTitle>
            <CardDescription>
              {user?.mustChangePassword
                ? 'Your account is using a temporary password. Set a new 12+ character password to unlock your workspace.'
                : 'Choose a new password of at least 12 characters. All active sessions will be signed out.'}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            <ChangePasswordForm />
            {user && !user.mustChangePassword ? (
              <div className="border-t border-border pt-3 text-right">
                <Link
                  href={getDefaultRouteForUser(user)}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Return to workspace
                </Link>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>

      <footer className="mx-auto w-full max-w-4xl text-xs text-muted-foreground">
        SnapScan Security · Session revocation enforced on password updates
      </footer>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <ProtectedRouteGuard allowWhenPasswordChangeRequired>
      <ChangePasswordView />
    </ProtectedRouteGuard>
  );
}
