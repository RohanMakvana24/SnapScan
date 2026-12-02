'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { AlertCircle, ArrowLeft, KeyRound, Loader2, Save, ShieldAlert } from 'lucide-react';
import type { OwnerDetailDto, UserStatus } from '@snapscan/shared';
import { AdminShell } from '@/components/layouts/admin-shell';
import {
  CredentialHandoverDialog,
  type CredentialHandoverPayload,
} from '@/components/shared/credential-handover-dialog';
import {
  BusinessStatusBadge,
  PublicationStatusBadge,
  UserStatusBadge,
} from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAdminOwnerDetailQuery,
  useResetOwnerPasswordMutation,
  useUpdateOwnerMutation,
  useUpdateOwnerStatusMutation,
} from '@/features/admin-owners/hooks/use-admin-owners';
import { toast } from '@/hooks/use-toast';

function OwnerProfileForm({ owner }: { owner: OwnerDetailDto }) {
  const updateOwnerMutation = useUpdateOwnerMutation(owner.id);
  const [fullName, setFullName] = useState(owner.fullName);
  const [email, setEmail] = useState(owner.email);
  const [phone, setPhone] = useState(owner.phone ?? '');

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      await updateOwnerMutation.mutateAsync({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
      });
      toast.success('Owner profile updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update owner');
    }
  };

  return (
    <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="owner-edit-name" className="text-sm font-medium">
          Full Name
        </label>
        <Input
          id="owner-edit-name"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="owner-edit-email" className="text-sm font-medium">
          Login Email
        </label>
        <Input
          id="owner-edit-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <label htmlFor="owner-edit-phone" className="text-sm font-medium">
          Phone Number
        </label>
        <Input id="owner-edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      </div>
      <Button type="submit" disabled={updateOwnerMutation.isPending}>
        {updateOwnerMutation.isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Save className="h-4 w-4" aria-hidden="true" />
        )}
        Save Owner Profile
      </Button>
    </form>
  );
}

export default function AdminOwnerDetailPage() {
  const params = useParams<{ ownerId: string }>();
  const ownerId = params.ownerId;

  const detailQuery = useAdminOwnerDetailQuery(ownerId);
  const statusMutation = useUpdateOwnerStatusMutation(ownerId);
  const resetPasswordMutation = useResetOwnerPasswordMutation(ownerId);

  const [pendingStatus, setPendingStatus] = useState<UserStatus | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [handover, setHandover] = useState<CredentialHandoverPayload | null>(null);

  const owner = detailQuery.data;

  return (
    <AdminShell activeSection="owners">
      {detailQuery.isLoading ? (
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-72 w-full" />
        </div>
      ) : detailQuery.isError || !owner ? (
        <div className="mx-auto max-w-xl rounded-xl border border-border bg-card p-8 text-center">
          <AlertCircle className="mx-auto mb-3 h-7 w-7 text-destructive" aria-hidden="true" />
          <h1 className="text-lg font-semibold">Owner Not Found</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {detailQuery.error instanceof Error
              ? detailQuery.error.message
              : 'Requested business owner account does not exist.'}
          </p>
          <Button className="mt-4" variant="outline" asChild>
            <Link href="/admin/owners">Return to Owners</Link>
          </Button>
        </div>
      ) : (
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <Button variant="ghost" size="sm" asChild className="-ml-2">
                <Link href="/admin/owners">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back to Business Owners
                </Link>
              </Button>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight">{owner.fullName}</h1>
                <UserStatusBadge status={owner.status} />
                {owner.mustChangePassword ? (
                  <Badge variant="warning">Temp Password Pending</Badge>
                ) : null}
              </div>
              <p className="font-mono text-xs text-muted-foreground">
                {owner.email} · Last login:{' '}
                {owner.lastLoginAt ? new Date(owner.lastLoginAt).toLocaleString() : 'Never'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setResetConfirmOpen(true)}>
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                Reset Password
              </Button>
              {owner.status === 'ACTIVE' ? (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => setPendingStatus('SUSPENDED')}
                >
                  <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                  Suspend Owner
                </Button>
              ) : (
                <Button size="sm" onClick={() => setPendingStatus('ACTIVE')}>
                  Activate Owner
                </Button>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <Card className="lg:col-span-3">
              <CardHeader>
                <CardTitle className="text-base">Owner Account Profile</CardTitle>
                <CardDescription>Edit contact information and login email</CardDescription>
              </CardHeader>
              <CardContent>
                <OwnerProfileForm key={`${owner.id}-${owner.updatedAt}`} owner={owner} />
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base">Assigned Businesses</CardTitle>
                <CardDescription>Tenant workspaces accessible by this owner</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {owner.businesses.length > 0 ? (
                  owner.businesses.map((biz) => (
                    <Link
                      key={biz.membershipId}
                      href={`/admin/businesses/${biz.businessId}`}
                      className="block py-3 text-sm transition-colors hover:text-primary"
                    >
                      <p className="font-semibold text-foreground">{biz.name}</p>
                      <p className="font-mono text-xs text-muted-foreground">/b/{biz.slug}</p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <BusinessStatusBadge status={biz.status} archivedAt={biz.archivedAt} />
                        <PublicationStatusBadge status={biz.publicationStatus} />
                      </div>
                    </Link>
                  ))
                ) : (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    This owner is not assigned to any business yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Security & Account Activity</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {owner.recentAuditLogs.length > 0 ? (
                owner.recentAuditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-mono text-xs font-semibold text-foreground">
                        {log.action}
                      </span>
                      <p className="text-xs text-muted-foreground">
                        Actor: {log.actorName ?? 'System'} ({log.actorEmail ?? 'system'})
                      </p>
                    </div>
                    <time className="font-mono text-xs text-muted-foreground">
                      {new Date(log.createdAt).toLocaleString()}
                    </time>
                  </div>
                ))
              ) : (
                <p className="py-4 text-sm text-muted-foreground">No recent activity recorded.</p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingStatus)}
        onOpenChange={(open) => {
          if (!open) setPendingStatus(null);
        }}
        title={`${pendingStatus === 'ACTIVE' ? 'Activate' : 'Suspend'} Owner Account?`}
        description={
          pendingStatus === 'SUSPENDED'
            ? 'Suspending immediately revokes all active browser sessions and refresh tokens for this owner across all devices.'
            : 'Activating restores login access to assigned active businesses.'
        }
        destructive={pendingStatus === 'SUSPENDED'}
        isPending={statusMutation.isPending}
        confirmLabel={`Confirm ${pendingStatus ?? ''}`}
        onConfirm={async () => {
          if (!pendingStatus) return;
          try {
            await statusMutation.mutateAsync({ status: pendingStatus });
            toast.success(`Owner status updated to ${pendingStatus}`);
            setPendingStatus(null);
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Status update failed');
          }
        }}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onOpenChange={setResetConfirmOpen}
        title="Reset Owner Temporary Password?"
        description="Generates a new one-time temporary password, enforces a password change on next login, and immediately revokes all current sessions."
        confirmLabel="Generate Temporary Password"
        isPending={resetPasswordMutation.isPending}
        onConfirm={async () => {
          if (!owner) return;
          try {
            const res = await resetPasswordMutation.mutateAsync();
            setResetConfirmOpen(false);
            setHandover({
              ownerName: owner.fullName,
              email: res.email,
              temporaryPassword: res.generatedTemporaryPassword,
              contextLabel:
                'A fresh temporary password has been generated. All previous sessions have been revoked.',
            });
          } catch (error) {
            toast.error(error instanceof Error ? error.message : 'Password reset failed');
          }
        }}
      />

      <CredentialHandoverDialog payload={handover} onClose={() => setHandover(null)} />
    </AdminShell>
  );
}
