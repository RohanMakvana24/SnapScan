'use client';

import { Laptop, LogOut, Smartphone, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  useLogoutAllMutation,
  useRevokeSessionMutation,
  useSessionsQuery,
} from '../hooks/use-auth';

function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function SessionManager() {
  const sessionsQuery = useSessionsQuery();
  const revokeMutation = useRevokeSessionMutation();
  const logoutAllMutation = useLogoutAllMutation();

  if (sessionsQuery.isPending) {
    return <LoadingState variant="skeleton" label="Loading active sessions" />;
  }

  if (sessionsQuery.isError) {
    return (
      <ErrorState
        title="Unable to load active sessions"
        message={sessionsQuery.error.message}
        code={sessionsQuery.error.code}
        requestId={sessionsQuery.error.requestId}
        onRetry={() => void sessionsQuery.refetch()}
      />
    );
  }

  const sessions = sessionsQuery.data ?? [];

  if (sessions.length === 0) {
    return (
      <EmptyState
        title="No active sessions found"
        description="Your active signed-in devices will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Review active browser and device sessions and revoke access immediately if needed.
        </p>
        <Button
          variant="outline"
          size="sm"
          disabled={logoutAllMutation.isPending}
          onClick={() => logoutAllMutation.mutate()}
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign out all devices
        </Button>
      </div>

      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {sessions.map((session) => {
          const isMobile = /iphone|ipad|android/i.test(session.userAgent);
          return (
            <li
              key={session.id}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  {isMobile ? (
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Laptop className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {session.deviceName}
                    </span>
                    {session.isCurrent ? <Badge variant="success">Current session</Badge> : null}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Last active: {formatTimestamp(session.lastActiveAt)}
                    {session.ipAddress ? ` · IP: ${session.ipAddress}` : ''}
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                disabled={revokeMutation.isPending}
                onClick={() => revokeMutation.mutate(session.id)}
                className="self-start text-destructive hover:bg-[var(--status-error-bg)] hover:text-[var(--status-error)] sm:self-auto"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Revoke
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
