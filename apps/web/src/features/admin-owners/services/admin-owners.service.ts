import type {
  BusinessOwnerMemberDto,
  CreateOwnerResponseData,
  OwnerDetailDto,
  OwnerSummaryDto,
  PaginatedOwnersResponseData,
  ResetOwnerPasswordResponseData,
  UserStatus,
} from '@snapscan/shared';
import { apiClient, ensureCsrfTokenHeader } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/api';

export interface OwnerListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ALL' | UserStatus;
  sortBy?: 'createdAt' | 'fullName' | 'lastLoginAt';
  sortOrder?: 'asc' | 'desc';
}

export const adminOwnersService = {
  async listOwners(filters: OwnerListFilters): Promise<PaginatedOwnersResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<PaginatedOwnersResponseData>>(
      '/admin/owners',
      {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.sortBy ? { sortBy: filters.sortBy } : {}),
          ...(filters.sortOrder ? { sortOrder: filters.sortOrder } : {}),
        },
      },
    );
    return res.data.data;
  },

  async getOwnerDetail(ownerId: string): Promise<OwnerDetailDto> {
    const res = await apiClient.get<ApiSuccessResponse<{ owner: OwnerDetailDto }>>(
      `/admin/owners/${encodeURIComponent(ownerId)}`,
    );
    return res.data.data.owner;
  },

  async createOwner(payload: {
    fullName: string;
    email: string;
    phone?: string | null;
  }): Promise<CreateOwnerResponseData> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<CreateOwnerResponseData>>(
      '/admin/owners',
      payload,
      { headers },
    );
    return res.data.data;
  },

  async updateOwner(
    ownerId: string,
    payload: { fullName?: string; email?: string; phone?: string | null },
  ): Promise<OwnerSummaryDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ owner: OwnerSummaryDto }>>(
      `/admin/owners/${encodeURIComponent(ownerId)}`,
      payload,
      { headers },
    );
    return res.data.data.owner;
  },

  async updateOwnerStatus(
    ownerId: string,
    payload: { status: UserStatus; reason?: string },
  ): Promise<OwnerSummaryDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ owner: OwnerSummaryDto }>>(
      `/admin/owners/${encodeURIComponent(ownerId)}/status`,
      payload,
      { headers },
    );
    return res.data.data.owner;
  },

  async resetOwnerPassword(ownerId: string): Promise<ResetOwnerPasswordResponseData> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<ResetOwnerPasswordResponseData>>(
      `/admin/owners/${encodeURIComponent(ownerId)}/reset-password`,
      {},
      { headers },
    );
    return res.data.data;
  },

  async assignOwnerToBusiness(
    businessId: string,
    payload:
      | { mode: 'existing'; userId: string }
      | { mode: 'create'; fullName: string; email: string; phone?: string | null },
  ): Promise<{
    member: BusinessOwnerMemberDto;
    ownerCreated: boolean;
    generatedTemporaryPassword?: string;
  }> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<
      ApiSuccessResponse<{
        member: BusinessOwnerMemberDto;
        ownerCreated: boolean;
        generatedTemporaryPassword?: string;
      }>
    >(`/admin/businesses/${encodeURIComponent(businessId)}/owners`, payload, { headers });
    return res.data.data;
  },

  async removeOwnerFromBusiness(businessId: string, ownerId: string): Promise<void> {
    const headers = await ensureCsrfTokenHeader();
    await apiClient.delete(
      `/admin/businesses/${encodeURIComponent(businessId)}/owners/${encodeURIComponent(ownerId)}`,
      { headers },
    );
  },
};
