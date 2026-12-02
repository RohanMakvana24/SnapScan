export const queryKeys = {
  system: {
    all: ['system'] as const,
    health: () => [...queryKeys.system.all, 'health'] as const,
    ready: () => [...queryKeys.system.all, 'ready'] as const,
  },
  auth: {
    all: ['auth'] as const,
    me: () => [...queryKeys.auth.all, 'me'] as const,
    sessions: () => [...queryKeys.auth.all, 'sessions'] as const,
  },
  adminCategories: {
    all: ['admin-categories'] as const,
    list: () => [...queryKeys.adminCategories.all, 'list'] as const,
  },
  adminBusinesses: {
    all: ['admin-businesses'] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.adminBusinesses.all, 'list', filters ?? {}] as const,
    detail: (businessId: string) =>
      [...queryKeys.adminBusinesses.all, 'detail', businessId] as const,
  },
  adminOwners: {
    all: ['admin-owners'] as const,
    list: (filters?: Record<string, unknown>) =>
      [...queryKeys.adminOwners.all, 'list', filters ?? {}] as const,
    detail: (ownerId: string) => [...queryKeys.adminOwners.all, 'detail', ownerId] as const,
  },
  ownerBusinesses: {
    all: ['owner-businesses'] as const,
    list: () => [...queryKeys.ownerBusinesses.all, 'list'] as const,
    detail: (businessId: string) =>
      [...queryKeys.ownerBusinesses.all, 'detail', businessId] as const,
  },
  publicBusinesses: {
    all: ['public-businesses'] as const,
    bySlug: (slug: string) => [...queryKeys.publicBusinesses.all, slug] as const,
  },
  menu: {
    all: ['menu'] as const,
    categories: (businessId: string, includeArchived = false) =>
      [...queryKeys.menu.all, 'admin', businessId, 'categories', { includeArchived }] as const,
    items: (businessId: string, filters?: Record<string, unknown>) =>
      [...queryKeys.menu.all, 'admin', businessId, 'items', filters ?? {}] as const,
    item: (businessId: string, itemId: string) =>
      [...queryKeys.menu.all, 'admin', businessId, 'item', itemId] as const,
    socialLinks: (businessId: string) =>
      [...queryKeys.menu.all, 'admin', businessId, 'social-links'] as const,
    settings: (businessId: string) =>
      [...queryKeys.menu.all, 'admin', businessId, 'settings'] as const,
    bundle: (businessId: string) => [...queryKeys.menu.all, 'admin', businessId, 'bundle'] as const,
    ownerCategories: (businessId: string) =>
      [...queryKeys.menu.all, 'owner', businessId, 'categories'] as const,
    ownerItems: (businessId: string, filters?: Record<string, unknown>) =>
      [...queryKeys.menu.all, 'owner', businessId, 'items', filters ?? {}] as const,
    ownerItem: (businessId: string, itemId: string) =>
      [...queryKeys.menu.all, 'owner', businessId, 'item', itemId] as const,
    ownerSocialLinks: (businessId: string) =>
      [...queryKeys.menu.all, 'owner', businessId, 'social-links'] as const,
    ownerSettings: (businessId: string) =>
      [...queryKeys.menu.all, 'owner', businessId, 'settings'] as const,
    ownerBundle: (businessId: string) =>
      [...queryKeys.menu.all, 'owner', businessId, 'bundle'] as const,
  },
} as const;
