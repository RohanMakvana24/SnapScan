'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, CheckCircle2, Database, RefreshCw, ServerOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingState } from '@/components/shared/loading-state';
import { ApiClientError } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-keys';
import { systemService } from '@/services/system.service';

export function SystemStatusCard() {
  const healthQuery = useQuery({
    queryKey: queryKeys.system.health(),
    queryFn: () => systemService.getHealth(),
  });

  const readinessQuery = useQuery({
    queryKey: queryKeys.system.ready(),
    queryFn: () => systemService.getReadiness(),
    retry: false,
  });

  const isRefreshing = healthQuery.isFetching || readinessQuery.isFetching;

  const handleRefresh = () => {
    void Promise.all([healthQuery.refetch(), readinessQuery.refetch()]);
  };

  const readinessError =
    readinessQuery.error instanceof ApiClientError ? readinessQuery.error : null;

  return (
    <Card className="border-[var(--border-strong)]">
      <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-base">Live API & Database Diagnostics</CardTitle>
          </div>
          <CardDescription className="mt-1">
            Connected via centralized Axios client and TanStack Query to{' '}
            <code className="font-mono text-xs">/api/v1</code>.
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isRefreshing}
          aria-label="Refresh API and database status"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh
        </Button>
      </CardHeader>

      <CardContent className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">GET /api/v1/health</span>
            {healthQuery.isPending ? (
              <Badge variant="neutral">Checking</Badge>
            ) : healthQuery.isError ? (
              <Badge variant="error">
                <ServerOff className="h-3 w-3" aria-hidden="true" />
                Offline
              </Badge>
            ) : (
              <Badge variant="success">
                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                Healthy
              </Badge>
            )}
          </div>

          <div className="mt-3">
            {healthQuery.isPending ? (
              <LoadingState variant="skeleton" label="Checking API health" />
            ) : healthQuery.isError ? (
              <ErrorState
                title="API process unreachable"
                message={
                  healthQuery.error instanceof ApiClientError
                    ? healthQuery.error.message
                    : 'Ensure the Express API server is running on port 5000.'
                }
                code={
                  healthQuery.error instanceof ApiClientError ? healthQuery.error.code : undefined
                }
                requestId={
                  healthQuery.error instanceof ApiClientError
                    ? healthQuery.error.requestId
                    : undefined
                }
                onRetry={() => void healthQuery.refetch()}
              />
            ) : (
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Service</dt>
                  <dd className="font-mono font-medium">{healthQuery.data.data.service}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Environment</dt>
                  <dd className="font-mono font-medium">{healthQuery.data.data.environment}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Uptime</dt>
                  <dd className="font-mono font-medium">{healthQuery.data.data.uptimeSeconds}s</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Request ID</dt>
                  <dd className="truncate font-mono text-[11px]">{healthQuery.data.requestId}</dd>
                </div>
              </dl>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-muted/40 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-xs text-muted-foreground">GET /api/v1/ready</span>
            {readinessQuery.isPending ? (
              <Badge variant="neutral">Checking</Badge>
            ) : readinessQuery.isError ? (
              <Badge variant="warning">
                <Database className="h-3 w-3" aria-hidden="true" />
                {readinessError?.statusCode === 503 ? '503 Unavailable' : 'Unreachable'}
              </Badge>
            ) : (
              <Badge variant="success">
                <Database className="h-3 w-3" aria-hidden="true" />
                MySQL Ready
              </Badge>
            )}
          </div>

          <div className="mt-3">
            {readinessQuery.isPending ? (
              <LoadingState variant="skeleton" label="Checking MySQL readiness" />
            ) : readinessQuery.isError ? (
              <ErrorState
                title={
                  readinessError?.statusCode === 503
                    ? 'MySQL database unavailable'
                    : 'Readiness check failed'
                }
                message={readinessError?.message ?? 'Unable to verify MySQL readiness.'}
                code={readinessError?.code}
                requestId={readinessError?.requestId}
                onRetry={() => void readinessQuery.refetch()}
              />
            ) : (
              <dl className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Database status</dt>
                  <dd className="font-mono font-medium uppercase">
                    {readinessQuery.data.data.checks.database.status}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Query latency</dt>
                  <dd className="font-mono font-medium">
                    {readinessQuery.data.data.checks.database.latencyMs ?? 0} ms
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Readiness</dt>
                  <dd className="font-mono font-medium">{readinessQuery.data.data.status}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Request ID</dt>
                  <dd className="truncate font-mono text-[11px]">
                    {readinessQuery.data.requestId}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
