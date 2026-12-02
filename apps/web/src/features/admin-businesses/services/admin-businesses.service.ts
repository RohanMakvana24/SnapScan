import type {
  AdminBusinessDetailDto,
  BusinessBrandingDto,
  BusinessCategoryDto,
  BusinessHourDto,
  BusinessStatus,
  CreateBusinessResponseData,
  MediaAssetDto,
  MediaPurpose,
  PaginatedBusinessesResponseData,
  PublicationStatus,
  SlugCheckResponseData,
} from '@snapscan/shared';
import type { ApiHourSlotPayload } from '@/components/shared/weekly-hours-utils';
import { apiClient, ensureCsrfTokenHeader } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/api';

export interface BusinessListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: 'ALL' | BusinessStatus;
  publicationStatus?: 'ALL' | PublicationStatus;
  categoryId?: string;
  includeArchived?: boolean;
  sortBy?: 'createdAt' | 'name' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateBusinessPayload {
  name: string;
  slug?: string;
  categoryId: string;
  tagline?: string | null;
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsappNumber?: string | null;
  websiteUrl?: string | null;
  currency: string;
  timezone: string;
  defaultLanguage: string;
  address: {
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    googleMapsUrl?: string | null;
  };
  hours: ApiHourSlotPayload[];
  branding: {
    logoAssetId?: string | null;
    coverAssetId?: string | null;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    appearanceMode: 'LIGHT' | 'DARK' | 'SYSTEM';
  };
  owner:
    | { mode: 'existing'; userId: string }
    | { mode: 'create'; fullName: string; email: string; phone?: string | null };
  initialStatus: 'ACTIVE' | 'INACTIVE';
  publicationStatus: 'DRAFT' | 'PUBLISHED';
}

export interface UpdateBusinessPayload {
  name: string;
  slug?: string;
  categoryId: string;
  tagline?: string | null;
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsappNumber?: string | null;
  websiteUrl?: string | null;
  currency: string;
  timezone: string;
  defaultLanguage: string;
  address?: {
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    country: string;
    postalCode: string;
    googleMapsUrl?: string | null;
  };
}

export interface UpdateBrandingPayload {
  logoAssetId?: string | null;
  coverAssetId?: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  appearanceMode: 'LIGHT' | 'DARK' | 'SYSTEM';
}

export const adminBusinessesService = {
  async listCategories(): Promise<BusinessCategoryDto[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ categories: BusinessCategoryDto[] }>>(
      '/admin/business-categories',
    );
    return res.data.data.categories;
  },

  async checkSlug(slug: string, excludeBusinessId?: string): Promise<SlugCheckResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<SlugCheckResponseData>>(
      '/admin/businesses/check-slug',
      {
        params: {
          slug,
          ...(excludeBusinessId ? { excludeBusinessId } : {}),
        },
      },
    );
    return res.data.data;
  },

  async listBusinesses(filters: BusinessListFilters): Promise<PaginatedBusinessesResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<PaginatedBusinessesResponseData>>(
      '/admin/businesses',
      {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 10,
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.publicationStatus ? { publicationStatus: filters.publicationStatus } : {}),
          ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
          ...(filters.includeArchived !== undefined
            ? { includeArchived: String(filters.includeArchived) }
            : {}),
          ...(filters.sortBy ? { sortBy: filters.sortBy } : {}),
          ...(filters.sortOrder ? { sortOrder: filters.sortOrder } : {}),
        },
      },
    );
    return res.data.data;
  },

  async getBusinessDetail(businessId: string): Promise<AdminBusinessDetailDto> {
    const res = await apiClient.get<ApiSuccessResponse<{ business: AdminBusinessDetailDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}`,
    );
    return res.data.data.business;
  },

  async createBusiness(payload: CreateBusinessPayload): Promise<CreateBusinessResponseData> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<CreateBusinessResponseData>>(
      '/admin/businesses',
      payload,
      { headers },
    );
    return res.data.data;
  },

  async updateBusiness(
    businessId: string,
    payload: UpdateBusinessPayload,
  ): Promise<AdminBusinessDetailDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.put<ApiSuccessResponse<{ business: AdminBusinessDetailDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}`,
      payload,
      { headers },
    );
    return res.data.data.business;
  },

  async updateBranding(
    businessId: string,
    payload: UpdateBrandingPayload,
  ): Promise<BusinessBrandingDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.put<ApiSuccessResponse<{ branding: BusinessBrandingDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/branding`,
      payload,
      { headers },
    );
    return res.data.data.branding;
  },

  async updateHours(businessId: string, hours: ApiHourSlotPayload[]): Promise<BusinessHourDto[]> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.put<ApiSuccessResponse<{ hours: BusinessHourDto[] }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/hours`,
      { hours },
      { headers },
    );
    return res.data.data.hours;
  },

  async updateStatus(
    businessId: string,
    payload: { status: BusinessStatus; reason?: string },
  ): Promise<AdminBusinessDetailDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ business: AdminBusinessDetailDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/status`,
      payload,
      { headers },
    );
    return res.data.data.business;
  },

  async updatePublication(
    businessId: string,
    publicationStatus: PublicationStatus,
  ): Promise<AdminBusinessDetailDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ business: AdminBusinessDetailDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/publication`,
      { publicationStatus },
      { headers },
    );
    return res.data.data.business;
  },

  async archiveBusiness(businessId: string): Promise<AdminBusinessDetailDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.delete<ApiSuccessResponse<{ business: AdminBusinessDetailDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}`,
      { headers },
    );
    return res.data.data.business;
  },

  async uploadMedia(params: {
    file: File;
    purpose: MediaPurpose;
    businessId?: string;
    onProgress?: (pct: number) => void;
  }): Promise<MediaAssetDto> {
    const headers = await ensureCsrfTokenHeader();
    const formData = new FormData();
    formData.append('purpose', params.purpose);
    if (params.businessId) {
      formData.append('businessId', params.businessId);
    }
    formData.append('file', params.file);

    const res = await apiClient.post<ApiSuccessResponse<{ asset: MediaAssetDto }>>(
      '/admin/media/upload',
      formData,
      {
        headers,
        onUploadProgress: (evt) => {
          if (params.onProgress && evt.total && evt.total > 0) {
            params.onProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      },
    );
    return res.data.data.asset;
  },

  async deleteMedia(assetId: string): Promise<void> {
    const headers = await ensureCsrfTokenHeader();
    await apiClient.delete(`/admin/media/${encodeURIComponent(assetId)}`, { headers });
  },
};
