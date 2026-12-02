'use client';

import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '@/lib/query-keys';
import { ownerBusinessesService } from '../services/owner-businesses.service';

export function useOwnerBusinessesQuery() {
  return useQuery({
    queryKey: queryKeys.ownerBusinesses.list(),
    queryFn: () => ownerBusinessesService.listMyBusinesses(),
  });
}

export function useOwnerBusinessDetailQuery(businessId: string | null) {
  return useQuery({
    queryKey: queryKeys.ownerBusinesses.detail(businessId ?? ''),
    queryFn: () => ownerBusinessesService.getMyBusinessDetail(businessId!),
    enabled: Boolean(businessId),
  });
}
