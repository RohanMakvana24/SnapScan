'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AvailabilityStatus,
  BulkItemAction,
  DefaultMenuView,
  SocialPlatform,
} from '@snapscan/shared';
import { queryKeys } from '@/lib/query-keys';
import {
  menuManagementService,
  type MenuItemFilters,
  type SaveMenuItemPayload,
} from '../services/menu-management.service';

function invalidateMenuKeys(queryClient: ReturnType<typeof useQueryClient>, businessId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: [...queryKeys.menu.all, 'admin', businessId] }),
    queryClient.invalidateQueries({ queryKey: [...queryKeys.menu.all, 'owner', businessId] }),
    queryClient.invalidateQueries({ queryKey: queryKeys.adminBusinesses.detail(businessId) }),
  ]);
}

// ============================================================================
// Admin Queries
// ============================================================================

export function useAdminMenuCategoriesQuery(businessId: string, includeArchived = false) {
  return useQuery({
    queryKey: queryKeys.menu.categories(businessId, includeArchived),
    queryFn: () => menuManagementService.listAdminCategories(businessId, includeArchived),
    enabled: Boolean(businessId),
  });
}

export function useAdminMenuItemsQuery(businessId: string, filters: MenuItemFilters) {
  return useQuery({
    queryKey: queryKeys.menu.items(businessId, filters as Record<string, unknown>),
    queryFn: () => menuManagementService.listAdminItems(businessId, filters),
    enabled: Boolean(businessId),
  });
}

export function useAdminMenuItemQuery(businessId: string, itemId: string) {
  return useQuery({
    queryKey: queryKeys.menu.item(businessId, itemId),
    queryFn: () => menuManagementService.getAdminItem(businessId, itemId),
    enabled: Boolean(businessId && itemId),
  });
}

export function useAdminSocialLinksQuery(businessId: string) {
  return useQuery({
    queryKey: queryKeys.menu.socialLinks(businessId),
    queryFn: () => menuManagementService.listAdminSocialLinks(businessId),
    enabled: Boolean(businessId),
  });
}

export function useAdminMenuSettingsQuery(businessId: string) {
  return useQuery({
    queryKey: queryKeys.menu.settings(businessId),
    queryFn: () => menuManagementService.getAdminSettings(businessId),
    enabled: Boolean(businessId),
  });
}

export function useAdminMenuBundleQuery(businessId: string) {
  return useQuery({
    queryKey: queryKeys.menu.bundle(businessId),
    queryFn: () => menuManagementService.getAdminBundle(businessId),
    enabled: Boolean(businessId),
  });
}

// ============================================================================
// Admin Category Mutations
// ============================================================================

export function useCreateMenuCategoryMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      name: string;
      slug?: string;
      description?: string | null;
      imageAssetId?: string | null;
      isActive?: boolean;
    }) => menuManagementService.createCategory(businessId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useUpdateMenuCategoryMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      categoryId,
      payload,
    }: {
      categoryId: string;
      payload: {
        name?: string;
        slug?: string;
        description?: string | null;
        imageAssetId?: string | null;
        isActive?: boolean;
      };
    }) => menuManagementService.updateCategory(businessId, categoryId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useReorderMenuCategoriesMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      menuManagementService.reorderCategories(businessId, orderedIds),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useArchiveMenuCategoryMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      categoryId,
      moveItemsToCategoryId,
    }: {
      categoryId: string;
      moveItemsToCategoryId?: string;
    }) => menuManagementService.archiveCategory(businessId, categoryId, moveItemsToCategoryId),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

// ============================================================================
// Admin Item & Variant Mutations
// ============================================================================

export function useCreateMenuItemMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: SaveMenuItemPayload) =>
      menuManagementService.createItem(businessId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useUpdateMenuItemMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ itemId, payload }: { itemId: string; payload: Partial<SaveMenuItemPayload> }) =>
      menuManagementService.updateItem(businessId, itemId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useUpdateMenuItemAvailabilityMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      availabilityStatus,
    }: {
      itemId: string;
      availabilityStatus: AvailabilityStatus;
    }) => menuManagementService.updateItemAvailability(businessId, itemId, availabilityStatus),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useUpdateMenuItemStatusMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      itemId,
      payload,
    }: {
      itemId: string;
      payload: { isActive?: boolean; isFeatured?: boolean };
    }) => menuManagementService.updateItemStatus(businessId, itemId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useDuplicateMenuItemMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => menuManagementService.duplicateItem(businessId, itemId),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useArchiveMenuItemMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (itemId: string) => menuManagementService.archiveItem(businessId, itemId),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useReorderMenuItemsMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: { categoryId?: string; orderedIds: string[] }) =>
      menuManagementService.reorderItems(businessId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useBulkUpdateMenuItemsMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      itemIds: string[];
      action: BulkItemAction;
      targetCategoryId?: string;
      amountOrPercent?: string | number;
      confirm: true;
    }) => menuManagementService.bulkUpdateItems(businessId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

// ============================================================================
// Admin Social Links & Menu Settings Mutations
// ============================================================================

export function useCreateSocialLinkMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      platform: SocialPlatform;
      label: string;
      url: string;
      isActive?: boolean;
    }) => menuManagementService.createSocialLink(businessId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useUpdateSocialLinkMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      linkId,
      payload,
    }: {
      linkId: string;
      payload: {
        platform?: SocialPlatform;
        label?: string;
        url?: string;
        isActive?: boolean;
      };
    }) => menuManagementService.updateSocialLink(businessId, linkId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useDeleteSocialLinkMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (linkId: string) => menuManagementService.deleteSocialLink(businessId, linkId),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useReorderSocialLinksMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (orderedIds: string[]) =>
      menuManagementService.reorderSocialLinks(businessId, orderedIds),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

export function useUpdateMenuSettingsMutation(businessId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      showProductImages: boolean;
      showDescriptions: boolean;
      showDietaryIndicators: boolean;
      showUnavailableItems: boolean;
      showFeaturedItems: boolean;
      showSocialLinks: boolean;
      defaultMenuView: DefaultMenuView;
    }) => menuManagementService.updateAdminSettings(businessId, payload),
    onSuccess: () => invalidateMenuKeys(queryClient, businessId),
  });
}

// ============================================================================
// Owner Read-Only Queries
// ============================================================================

export function useOwnerMenuCategoriesQuery(businessId: string | null) {
  return useQuery({
    queryKey: queryKeys.menu.ownerCategories(businessId ?? ''),
    queryFn: () => menuManagementService.listOwnerCategories(businessId!),
    enabled: Boolean(businessId),
  });
}

export function useOwnerMenuItemsQuery(businessId: string | null, filters: MenuItemFilters) {
  return useQuery({
    queryKey: queryKeys.menu.ownerItems(businessId ?? '', filters as Record<string, unknown>),
    queryFn: () => menuManagementService.listOwnerItems(businessId!, filters),
    enabled: Boolean(businessId),
  });
}

export function useOwnerSocialLinksQuery(businessId: string | null) {
  return useQuery({
    queryKey: queryKeys.menu.ownerSocialLinks(businessId ?? ''),
    queryFn: () => menuManagementService.listOwnerSocialLinks(businessId!),
    enabled: Boolean(businessId),
  });
}

export function useOwnerMenuSettingsQuery(businessId: string | null) {
  return useQuery({
    queryKey: queryKeys.menu.ownerSettings(businessId ?? ''),
    queryFn: () => menuManagementService.getOwnerSettings(businessId!),
    enabled: Boolean(businessId),
  });
}

export function useOwnerMenuBundleQuery(businessId: string | null) {
  return useQuery({
    queryKey: queryKeys.menu.ownerBundle(businessId ?? ''),
    queryFn: () => menuManagementService.getOwnerBundle(businessId!),
    enabled: Boolean(businessId),
  });
}
