import type { OwnerBusinessDetailDto, OwnerBusinessSummaryDto } from '@snapscan/shared';
import { apiClient } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/api';

export const ownerBusinessesService = {
  async listMyBusinesses(): Promise<OwnerBusinessSummaryDto[]> {
    const res =
      await apiClient.get<ApiSuccessResponse<{ businesses: OwnerBusinessSummaryDto[] }>>(
        '/owner/businesses',
      );
    return res.data.data.businesses;
  },

  async getMyBusinessDetail(businessId: string): Promise<OwnerBusinessDetailDto> {
    const res = await apiClient.get<ApiSuccessResponse<{ business: OwnerBusinessDetailDto }>>(
      `/owner/businesses/${encodeURIComponent(businessId)}`,
    );
    return res.data.data.business;
  },
};
