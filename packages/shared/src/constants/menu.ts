export const DIETARY_TYPES = ['VEG', 'NON_VEG', 'EGG', 'VEGAN', 'NOT_APPLICABLE'] as const;
export type DietaryType = (typeof DIETARY_TYPES)[number];

export const PRICING_TYPES = ['FIXED', 'VARIANT_BASED'] as const;
export type PricingType = (typeof PRICING_TYPES)[number];

export const AVAILABILITY_STATUSES = [
  'AVAILABLE',
  'OUT_OF_STOCK',
  'TEMPORARILY_UNAVAILABLE',
] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const SOCIAL_PLATFORMS = [
  'INSTAGRAM',
  'FACEBOOK',
  'YOUTUBE',
  'WHATSAPP',
  'THREADS',
  'LINKEDIN',
  'X',
  'WEBSITE',
  'OTHER',
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export const DEFAULT_MENU_VIEWS = ['GRID', 'LIST'] as const;
export type DefaultMenuView = (typeof DEFAULT_MENU_VIEWS)[number];

export const BULK_ITEM_ACTIONS = [
  'ENABLE',
  'DISABLE',
  'MARK_AVAILABLE',
  'MARK_OUT_OF_STOCK',
  'MOVE_CATEGORY',
  'INCREASE_PRICE_AMOUNT',
  'DECREASE_PRICE_AMOUNT',
  'INCREASE_PRICE_PERCENT',
  'DECREASE_PRICE_PERCENT',
] as const;
export type BulkItemAction = (typeof BULK_ITEM_ACTIONS)[number];

export function parseDecimalToMinorUnits(decimalString: string | number): number {
  const normalized =
    typeof decimalString === 'number' ? decimalString.toFixed(2) : decimalString.trim();
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) {
    return 0;
  }
  const negative = normalized.startsWith('-');
  const unsigned = negative ? normalized.slice(1) : normalized;
  const [wholePart = '0', fracPart = ''] = unsigned.split('.');
  const cents = Number(wholePart) * 100 + Number(fracPart.padEnd(2, '0'));
  return negative ? -cents : cents;
}

export function formatMoneyDisplay(decimalString: string | number, currency = 'INR'): string {
  const minor = parseDecimalToMinorUnits(decimalString);
  const whole = Math.trunc(minor / 100);
  const frac = Math.abs(minor % 100);
  const numericValue = minor / 100;

  try {
    const locale = currency === 'INR' ? 'en-IN' : 'en-US';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: frac === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(numericValue);
  } catch {
    const suffix = frac === 0 ? `${whole}` : `${whole}.${String(frac).padStart(2, '0')}`;
    return `${currency} ${suffix}`;
  }
}

export function slugifyMenuName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}
