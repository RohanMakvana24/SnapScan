import type {
  AvailabilityStatus,
  BulkItemAction,
  BusinessMenuBundleDto,
  DefaultMenuView,
  DietaryType,
  MenuCategoryDto,
  MenuItemDto,
  MenuItemVariantDto,
  MenuSettingsDto,
  PaginatedMenuItemsResponseData,
  PricingType,
  SocialLinkDto,
  SocialPlatform,
} from '@snapscan/shared';
import { apiClient, ensureCsrfTokenHeader } from '@/lib/api-client';
import type { ApiSuccessResponse } from '@/types/api';

export interface MenuItemFilters {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  availabilityStatus?: 'ALL' | AvailabilityStatus;
  dietaryType?: 'ALL' | DietaryType;
  isFeatured?: 'ALL' | 'true' | 'false';
  isActive?: 'ALL' | 'true' | 'false';
  includeArchived?: boolean;
  sortBy?: 'sortOrder' | 'name' | 'basePrice' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

export interface SaveMenuItemPayload {
  categoryId: string;
  name: string;
  slug?: string;
  description?: string | null;
  basePrice: string | number;
  compareAtPrice?: string | number | null;
  imageAssetId?: string | null;
  dietaryType: DietaryType;
  pricingType: PricingType;
  unitLabel?: string | null;
  availabilityStatus: AvailabilityStatus;
  isFeatured: boolean;
  isActive: boolean;
  sortOrder?: number;
  variants?: Array<{
    name: string;
    price: string | number;
    compareAtPrice?: string | number | null;
    unitLabel?: string | null;
    availabilityStatus: AvailabilityStatus;
    sortOrder?: number;
    isActive: boolean;
  }>;
}

export const menuManagementService = {
  // Categories
  async listAdminCategories(
    businessId: string,
    includeArchived = false,
  ): Promise<MenuCategoryDto[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ categories: MenuCategoryDto[] }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/categories`,
      { params: { includeArchived: String(includeArchived) } },
    );
    return res.data.data.categories;
  },

  async createCategory(
    businessId: string,
    payload: {
      name: string;
      slug?: string;
      description?: string | null;
      imageAssetId?: string | null;
      isActive?: boolean;
    },
  ): Promise<MenuCategoryDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<{ category: MenuCategoryDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/categories`,
      payload,
      { headers },
    );
    return res.data.data.category;
  },

  async updateCategory(
    businessId: string,
    categoryId: string,
    payload: {
      name?: string;
      slug?: string;
      description?: string | null;
      imageAssetId?: string | null;
      isActive?: boolean;
    },
  ): Promise<MenuCategoryDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ category: MenuCategoryDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/categories/${encodeURIComponent(categoryId)}`,
      payload,
      { headers },
    );
    return res.data.data.category;
  },

  async reorderCategories(businessId: string, orderedIds: string[]): Promise<MenuCategoryDto[]> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ categories: MenuCategoryDto[] }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/categories/reorder`,
      { orderedIds },
      { headers },
    );
    return res.data.data.categories;
  },

  async archiveCategory(
    businessId: string,
    categoryId: string,
    moveItemsToCategoryId?: string,
  ): Promise<MenuCategoryDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.delete<ApiSuccessResponse<{ category: MenuCategoryDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/categories/${encodeURIComponent(categoryId)}`,
      {
        headers,
        params: moveItemsToCategoryId ? { moveItemsToCategoryId } : undefined,
      },
    );
    return res.data.data.category;
  },

  // Items
  async listAdminItems(
    businessId: string,
    filters: MenuItemFilters,
  ): Promise<PaginatedMenuItemsResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<PaginatedMenuItemsResponseData>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items`,
      {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 24,
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
          ...(filters.availabilityStatus ? { availabilityStatus: filters.availabilityStatus } : {}),
          ...(filters.dietaryType ? { dietaryType: filters.dietaryType } : {}),
          ...(filters.isFeatured ? { isFeatured: filters.isFeatured } : {}),
          ...(filters.isActive ? { isActive: filters.isActive } : {}),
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

  async getAdminItem(businessId: string, itemId: string): Promise<MenuItemDto> {
    const res = await apiClient.get<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}`,
    );
    return res.data.data.item;
  },

  async createItem(businessId: string, payload: SaveMenuItemPayload): Promise<MenuItemDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items`,
      payload,
      { headers },
    );
    return res.data.data.item;
  },

  async updateItem(
    businessId: string,
    itemId: string,
    payload: Partial<SaveMenuItemPayload>,
  ): Promise<MenuItemDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}`,
      payload,
      { headers },
    );
    return res.data.data.item;
  },

  async updateItemAvailability(
    businessId: string,
    itemId: string,
    availabilityStatus: AvailabilityStatus,
  ): Promise<MenuItemDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}/availability`,
      { availabilityStatus },
      { headers },
    );
    return res.data.data.item;
  },

  async updateItemStatus(
    businessId: string,
    itemId: string,
    payload: { isActive?: boolean; isFeatured?: boolean },
  ): Promise<MenuItemDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}/status`,
      payload,
      { headers },
    );
    return res.data.data.item;
  },

  async duplicateItem(businessId: string, itemId: string): Promise<MenuItemDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}/duplicate`,
      {},
      { headers },
    );
    return res.data.data.item;
  },

  async archiveItem(businessId: string, itemId: string): Promise<MenuItemDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.delete<ApiSuccessResponse<{ item: MenuItemDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}`,
      { headers },
    );
    return res.data.data.item;
  },

  async reorderItems(
    businessId: string,
    payload: { categoryId?: string; orderedIds: string[] },
  ): Promise<MenuItemDto[]> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ items: MenuItemDto[] }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/reorder`,
      payload,
      { headers },
    );
    return res.data.data.items;
  },

  async bulkUpdateItems(
    businessId: string,
    payload: {
      itemIds: string[];
      action: BulkItemAction;
      targetCategoryId?: string;
      amountOrPercent?: string | number;
      confirm: true;
    },
  ): Promise<{ updatedCount: number; items: MenuItemDto[] }> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<
      ApiSuccessResponse<{ updatedCount: number; items: MenuItemDto[] }>
    >(`/admin/businesses/${encodeURIComponent(businessId)}/menu/items/bulk-update`, payload, {
      headers,
    });
    return res.data.data;
  },

  // Variants
  async createVariant(
    businessId: string,
    itemId: string,
    payload: {
      name: string;
      price: string | number;
      compareAtPrice?: string | number | null;
      unitLabel?: string | null;
      availabilityStatus: AvailabilityStatus;
      isActive: boolean;
    },
  ): Promise<MenuItemVariantDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<{ variant: MenuItemVariantDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}/variants`,
      payload,
      { headers },
    );
    return res.data.data.variant;
  },

  async removeVariant(businessId: string, itemId: string, variantId: string): Promise<void> {
    const headers = await ensureCsrfTokenHeader();
    await apiClient.delete(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/items/${encodeURIComponent(itemId)}/variants/${encodeURIComponent(variantId)}`,
      { headers },
    );
  },

  // Social Links
  async listAdminSocialLinks(businessId: string): Promise<SocialLinkDto[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ socialLinks: SocialLinkDto[] }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/social-links`,
    );
    return res.data.data.socialLinks;
  },

  async createSocialLink(
    businessId: string,
    payload: {
      platform: SocialPlatform;
      label: string;
      url: string;
      isActive?: boolean;
    },
  ): Promise<SocialLinkDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.post<ApiSuccessResponse<{ socialLink: SocialLinkDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/social-links`,
      payload,
      { headers },
    );
    return res.data.data.socialLink;
  },

  async updateSocialLink(
    businessId: string,
    linkId: string,
    payload: {
      platform?: SocialPlatform;
      label?: string;
      url?: string;
      isActive?: boolean;
    },
  ): Promise<SocialLinkDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ socialLink: SocialLinkDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/social-links/${encodeURIComponent(linkId)}`,
      payload,
      { headers },
    );
    return res.data.data.socialLink;
  },

  async deleteSocialLink(businessId: string, linkId: string): Promise<void> {
    const headers = await ensureCsrfTokenHeader();
    await apiClient.delete(
      `/admin/businesses/${encodeURIComponent(businessId)}/social-links/${encodeURIComponent(linkId)}`,
      { headers },
    );
  },

  async reorderSocialLinks(businessId: string, orderedIds: string[]): Promise<SocialLinkDto[]> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.patch<ApiSuccessResponse<{ socialLinks: SocialLinkDto[] }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/social-links/reorder`,
      { orderedIds },
      { headers },
    );
    return res.data.data.socialLinks;
  },

  // Settings & Full Bundle
  async getAdminSettings(businessId: string): Promise<MenuSettingsDto> {
    const res = await apiClient.get<ApiSuccessResponse<{ settings: MenuSettingsDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/settings`,
    );
    return res.data.data.settings;
  },

  async updateAdminSettings(
    businessId: string,
    payload: {
      showProductImages: boolean;
      showDescriptions: boolean;
      showDietaryIndicators: boolean;
      showUnavailableItems: boolean;
      showFeaturedItems: boolean;
      showSocialLinks: boolean;
      defaultMenuView: DefaultMenuView;
    },
  ): Promise<MenuSettingsDto> {
    const headers = await ensureCsrfTokenHeader();
    const res = await apiClient.put<ApiSuccessResponse<{ settings: MenuSettingsDto }>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/settings`,
      payload,
      { headers },
    );
    return res.data.data.settings;
  },

  async getAdminBundle(businessId: string): Promise<BusinessMenuBundleDto> {
    const res = await apiClient.get<ApiSuccessResponse<BusinessMenuBundleDto>>(
      `/admin/businesses/${encodeURIComponent(businessId)}/menu/bundle`,
    );
    return res.data.data;
  },

  // Owner read-only endpoints
  async listOwnerCategories(businessId: string): Promise<MenuCategoryDto[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ categories: MenuCategoryDto[] }>>(
      `/owner/businesses/${encodeURIComponent(businessId)}/menu/categories`,
    );
    return res.data.data.categories;
  },

  async listOwnerItems(
    businessId: string,
    filters: MenuItemFilters,
  ): Promise<PaginatedMenuItemsResponseData> {
    const res = await apiClient.get<ApiSuccessResponse<PaginatedMenuItemsResponseData>>(
      `/owner/businesses/${encodeURIComponent(businessId)}/menu/items`,
      {
        params: {
          page: filters.page ?? 1,
          limit: filters.limit ?? 24,
          ...(filters.search ? { search: filters.search } : {}),
          ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
          ...(filters.availabilityStatus ? { availabilityStatus: filters.availabilityStatus } : {}),
          ...(filters.dietaryType ? { dietaryType: filters.dietaryType } : {}),
          ...(filters.isFeatured ? { isFeatured: filters.isFeatured } : {}),
          ...(filters.sortBy ? { sortBy: filters.sortBy } : {}),
          ...(filters.sortOrder ? { sortOrder: filters.sortOrder } : {}),
        },
      },
    );
    return res.data.data;
  },

  async listOwnerSocialLinks(businessId: string): Promise<SocialLinkDto[]> {
    const res = await apiClient.get<ApiSuccessResponse<{ socialLinks: SocialLinkDto[] }>>(
      `/owner/businesses/${encodeURIComponent(businessId)}/social-links`,
    );
    return res.data.data.socialLinks;
  },

  async getOwnerSettings(businessId: string): Promise<MenuSettingsDto> {
    const res = await apiClient.get<ApiSuccessResponse<{ settings: MenuSettingsDto }>>(
      `/owner/businesses/${encodeURIComponent(businessId)}/menu/settings`,
    );
    return res.data.data.settings;
  },

  async getOwnerBundle(businessId: string): Promise<BusinessMenuBundleDto> {
    const res = await apiClient.get<ApiSuccessResponse<BusinessMenuBundleDto>>(
      `/owner/businesses/${encodeURIComponent(businessId)}/menu/bundle`,
    );
    return res.data.data;
  },
};
