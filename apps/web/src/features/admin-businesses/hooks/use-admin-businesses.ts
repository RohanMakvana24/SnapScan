'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BusinessStatus, PublicationStatus } from '@snapscan/shared';
import type { ApiHourSlotPayload } from '@/components/shared/weekly-hours-utils';
import { queryKeys } from '@/lib/query-keys';
import {
  adminBusinessesService,
  type BusinessListFilters,
  type CreateBusinessPayload,
  type UpdateBrandingPayload,
  type UpdateBusinessPayload,
} from '../services/admin-businesses.service';

export function useBusinessCategoriesQuery() {
  return useQuery({
    queryKey: queryKeys.adminCategories.list(),
    queryFn: () => adminBusinessesService.listCategories(),
    staleTime: 5 * 60_000,
  });
}

export function useAdminBusinessesQuery(filters: BusinessListFilters) {
  return useQuery({
    queryKey: queryKeys.adminBusinesses.list(filters as Record<string, unknown>),
    queryFn: () => adminBusinessesService.listBusinesses(filters),
  });
}

export function useAdminBusinessDetailQuery(businessId: string) {
  return useQuery({
    queryKey: queryKeys.adminBusinesses.detail(businessId),
    queryFn: () => adminBusinessesService.getBusinessDetail(businessId),
    enabled: Boolean(businessId),
  });
}

export function useCreateBusinessMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateBusinessPayload) => adminBusinessesService.createBusiness(payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
      ]);
    },
  });
}

export function useUpdateBusinessMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateBusinessPayload) =>
      adminBusinessesService.updateBusiness(businessId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
      ]);
    },
  });
}

export function useUpdateBusinessBrandingMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateBrandingPayload) =>
      adminBusinessesService.updateBranding(businessId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
      ]);
    },
  });
}

export function useUpdateBusinessHoursMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (hours: ApiHourSlotPayload[]) =>
      adminBusinessesService.updateHours(businessId, hours),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.adminBusinesses.detail(businessId),
      });
    },
  });
}

export function useUpdateBusinessStatusMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { status: BusinessStatus; reason?: string }) =>
      adminBusinessesService.updateStatus(businessId, payload),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
      ]);
    },
  });
}

export function useUpdateBusinessPublicationMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (publicationStatus: PublicationStatus) =>
      adminBusinessesService.updatePublication(businessId, publicationStatus),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
      ]);
    },
  });
}

export function useArchiveBusinessMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminBusinessesService.archiveBusiness(businessId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.adminOwners.all }),
      ]);
    },
  });
}
