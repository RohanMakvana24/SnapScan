'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Loader2, Plus, Search, Users } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import type { UserStatus } from '@snapscan/shared';
import { AdminShell } from '@/components/layouts/admin-shell';
import {
  CredentialHandoverDialog,
  type CredentialHandoverPayload,
} from '@/components/shared/credential-handover-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { BusinessStatusBadge, UserStatusBadge } from '@/components/shared/status-badges';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAdminOwnersQuery,
  useCreateOwnerMutation,
} from '@/features/admin-owners/hooks/use-admin-owners';

export default function AdminOwnersPage() {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | UserStatus>('ALL');
  const [sortBy, setSortBy] = useState<'createdAt' | 'fullName' | 'lastLoginAt'>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [handover, setHandover] = useState<CredentialHandoverPayload | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const ownersQuery = useAdminOwnersQuery({
    page,
    limit: 10,
    search: debouncedSearch || undefined,
    status: statusFilter,
    sortBy,
    sortOrder,
  });

  const createOwnerMutation = useCreateOwnerMutation();

  const handleCreateOwner = async (event: React.FormEvent) => {
    event.preventDefault();
    try {
      const res = await createOwnerMutation.mutateAsync({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || null,
      });
      setCreateOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      toast.success(`Owner account created for ${res.owner.fullName}`);
      setHandover({
        ownerName: res.owner.fullName,
        email: res.owner.email,
        temporaryPassword: res.generatedTemporaryPassword,
        contextLabel:
          'Standalone business owner account created. You can assign this owner during business onboarding or inside any business workspace.',
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create owner account');
    }
  };

  const items = ownersQuery.data?.items ?? [];
  const pagination = ownersQuery.data?.pagination;

  return (
    <AdminShell activeSection="owners">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Business Owners</h1>
            <p className="text-sm text-muted-foreground">
              Manage provisioned `BUSINESS_OWNER` accounts, statuses, and one-time credential
              resets.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Owner
          </Button>
        </div>

        {/* Filters */}
        <Card>
          <CardContent className="grid gap-3 pt-5 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                placeholder="Search owners by name, email, or phone..."
                aria-label="Search owners"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select
              aria-label="Filter owners by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | UserStatus);
                setPage(1);
              }}
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>

            <Select
              aria-label="Sort owners"
              value={`${sortBy}:${sortOrder}`}
              onChange={(e) => {
                const [sb, so] = e.target.value.split(':') as [
                  'createdAt' | 'fullName' | 'lastLoginAt',
                  'asc' | 'desc',
                ];
                setSortBy(sb);
                setSortOrder(so);
                setPage(1);
              }}
            >
              <option value="createdAt:desc">Newest First</option>
              <option value="fullName:asc">Name (A–Z)</option>
              <option value="lastLoginAt:desc">Last Login</option>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle id="owners-table-heading" className="text-base">
              Owner Accounts
            </CardTitle>
            <CardDescription>
              {pagination
                ? `Showing ${items.length} of ${pagination.total} owner accounts`
                : 'Loading owner directory...'}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0">
            {ownersQuery.isLoading ? (
              <div className="space-y-3 p-6">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : items.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Users className="h-5 w-5" aria-hidden="true" />}
                  title="No business owners found"
                  description="Create an owner account here or onboard a new business directly."
                  action={
                    <Button onClick={() => setCreateOpen(true)}>
                      <Plus className="h-4 w-4" aria-hidden="true" />
                      Create First Owner
                    </Button>
                  }
                />
              </div>
            ) : (
              <>
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby="owners-table-heading"
                  className="hidden overflow-x-auto md:block"
                >
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-y border-border bg-muted/40 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <th scope="col" className="px-5 py-3">
                          Owner
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Status
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Assigned Businesses
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Security State
                        </th>
                        <th scope="col" className="px-5 py-3 text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {items.map((owner) => (
                        <tr key={owner.id} className="hover:bg-muted/25">
                          <td className="px-5 py-3.5">
                            <Link
                              href={`/admin/owners/${owner.id}`}
                              className="font-semibold text-foreground hover:text-primary"
                            >
                              {owner.fullName}
                            </Link>
                            <p className="font-mono text-xs text-muted-foreground">{owner.email}</p>
                            {owner.phone ? (
                              <p className="text-xs text-muted-foreground">{owner.phone}</p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5">
                            <UserStatusBadge status={owner.status} />
                          </td>
                          <td className="px-4 py-3.5">
                            {owner.businesses.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {owner.businesses.map((biz) => (
                                  <Link
                                    key={biz.membershipId}
                                    href={`/admin/businesses/${biz.businessId}`}
                                    className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs hover:border-primary"
                                  >
                                    <span>{biz.name}</span>
                                    <BusinessStatusBadge
                                      status={biz.status}
                                      archivedAt={biz.archivedAt}
                                    />
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">Unassigned</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            {owner.mustChangePassword ? (
                              <Badge variant="warning">Temp Password Pending</Badge>
                            ) : (
                              <Badge variant="neutral">Verified</Badge>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button size="sm" variant="outline" asChild>
                              <Link href={`/admin/owners/${owner.id}`}>Manage</Link>
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="divide-y divide-border md:hidden">
                  {items.map((owner) => (
                    <div key={owner.id} className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Link
                            href={`/admin/owners/${owner.id}`}
                            className="font-semibold text-foreground hover:text-primary"
                          >
                            {owner.fullName}
                          </Link>
                          <p className="font-mono text-xs text-muted-foreground">{owner.email}</p>
                        </div>
                        <Button size="sm" variant="outline" asChild>
                          <Link href={`/admin/owners/${owner.id}`}>Manage</Link>
                        </Button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <UserStatusBadge status={owner.status} />
                        <Badge variant="neutral">{owner.businesses.length} business(es)</Badge>
                      </div>
                    </div>
                  ))}
                </div>

                {pagination && pagination.totalPages > 1 ? (
                  <div className="flex items-center justify-between border-t border-border px-5 py-3 text-xs text-muted-foreground">
                    <span>
                      Page {pagination.page} of {pagination.totalPages}
                    </span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pagination.page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pagination.page >= pagination.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Create Owner Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Business Owner Account</DialogTitle>
            <DialogDescription>
              Generates a secure temporary password shown once after creation. Public registration
              remains disabled.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={(e) => void handleCreateOwner(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="create-owner-name" className="text-sm font-medium">
                Full Name <span className="text-destructive">*</span>
              </label>
              <Input
                id="create-owner-name"
                required
                placeholder="Priya Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="create-owner-email" className="text-sm font-medium">
                Login Email <span className="text-destructive">*</span>
              </label>
              <Input
                id="create-owner-email"
                type="email"
                required
                placeholder="priya@teastreet.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="create-owner-phone" className="text-sm font-medium">
                Phone Number (Optional)
              </label>
              <Input
                id="create-owner-phone"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
                disabled={createOwnerMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createOwnerMutation.isPending}>
                {createOwnerMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                Create Owner
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <CredentialHandoverDialog payload={handover} onClose={() => setHandover(null)} />
    </AdminShell>
  );
}
