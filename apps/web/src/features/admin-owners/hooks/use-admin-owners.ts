'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { UserStatus } from '@snapscan/shared';
import { queryKeys } from '@/lib/query-keys';
import { adminOwnersService, type OwnerListFilters } from '../services/admin-owners.service';

export function useAdminOwnersQuery(filters: OwnerListFilters) {
  return useQuery({
    queryKey: queryKeys.adminOwners.list(filters as Record<string, unknown>),
    queryFn: () => adminOwnersService.listOwners(filters),
  });
}

export function useAdminOwnerDetailQuery(ownerId: string) {
  return useQuery({
    queryKey: queryKeys.adminOwners.detail(ownerId),
    queryFn: () => adminOwnersService.getOwnerDetail(ownerId),
    enabled: Boolean(ownerId),
  });
}

export function useCreateOwnerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { fullName: string; email: string; phone?: string | null }) =>
      adminOwnersService.createOwner(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all });
    },
  });
}

export function useUpdateOwnerMutation(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { fullName?: string; email?: string; phone?: string | null }) =>
      adminOwnersService.updateOwner(ownerId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.detail(ownerId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
      ]);
    },
  });
}

export function useUpdateOwnerStatusMutation(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { status: UserStatus; reason?: string }) =>
      adminOwnersService.updateOwnerStatus(ownerId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.detail(ownerId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
      ]);
    },
  });
}

export function useResetOwnerPasswordMutation(ownerId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminOwnersService.resetOwnerPassword(ownerId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.detail(ownerId) });
    },
  });
}

export function useAssignBusinessOwnerMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      payload:
        | { mode: 'existing'; userId: string }
        | { mode: 'create'; fullName: string; email: string; phone?: string | null },
    ) => adminOwnersService.assignOwnerToBusiness(businessId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
      ]);
    },
  });
}

export function useRemoveBusinessOwnerMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ownerId: string) =>
      adminOwnersService.removeOwnerFromBusiness(businessId, ownerId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
      ]);
    },
  });
}
