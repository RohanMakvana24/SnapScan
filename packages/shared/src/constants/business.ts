export const RESERVED_BUSINESS_SLUGS = [
  'admin',
  'dashboard',
  'login',
  'api',
  'settings',
  'support',
  'auth',
  'change-password',
  'b',
  'uploads',
  'health',
  'ready',
] as const;

export const DEFAULT_BUSINESS_CATEGORIES = [
  {
    name: 'Restaurant',
    slug: 'restaurant',
    description: 'Full-service restaurants, bistros, and dining rooms.',
    sortOrder: 1,
  },
  {
    name: 'Cafe',
    slug: 'cafe',
    description: 'Coffee shops, espresso bars, and tea houses.',
    sortOrder: 2,
  },
  {
    name: 'Bakery',
    slug: 'bakery',
    description: 'Artisanal bakeries, patisseries, and dessert kitchens.',
    sortOrder: 3,
  },
  {
    name: 'Sweet Shop',
    slug: 'sweet-shop',
    description: 'Mithai stores, confectioneries, and traditional sweet shops.',
    sortOrder: 4,
  },
  {
    name: 'Fast Food',
    slug: 'fast-food',
    description: 'Quick-service counters, street food, and takeaway spots.',
    sortOrder: 5,
  },
  {
    name: 'Salon',
    slug: 'salon',
    description: 'Hair salons, spas, grooming studios, and beauty parlours.',
    sortOrder: 6,
  },
  {
    name: 'Gym',
    slug: 'gym',
    description: 'Fitness studios, gyms, yoga, and wellness centers.',
    sortOrder: 7,
  },
  {
    name: 'Hotel',
    slug: 'hotel',
    description: 'Hotels, resorts, and hospitality properties.',
    sortOrder: 8,
  },
  {
    name: 'Retail Store',
    slug: 'retail-store',
    description: 'Boutiques, specialty shops, and local retail storefronts.',
    sortOrder: 9,
  },
  {
    name: 'Other',
    slug: 'other',
    description: 'Other local businesses and service storefronts.',
    sortOrder: 10,
  },
] as const;

export const DAYS_OF_WEEK = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export function slugifyBusinessName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isReservedBusinessSlug(slug: string): boolean {
  return (RESERVED_BUSINESS_SLUGS as readonly string[]).includes(slug.trim().toLowerCase());
}
