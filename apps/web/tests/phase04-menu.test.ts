import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import {
  AVAILABILITY_STATUSES,
  DIETARY_TYPES,
  SOCIAL_PLATFORMS,
  formatMoneyDisplay,
  parseDecimalToMinorUnits,
  slugifyMenuName,
} from '@snapscan/shared';

process.env.NEXT_PUBLIC_APP_NAME = 'SnapScan';
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000/api/v1';

describe('Phase 04 menu helpers, currency precision, and route proxy protection', () => {
  it('parses decimal prices cleanly to minor units and formats currency display strings', () => {
    expect(parseDecimalToMinorUnits('160.00')).toBe(16000);
    expect(parseDecimalToMinorUnits('49.5')).toBe(4950);
    expect(parseDecimalToMinorUnits('0')).toBe(0);
    expect(parseDecimalToMinorUnits('-10.00')).toBe(-1000);
    expect(parseDecimalToMinorUnits('12.345')).toBe(0);

    expect(formatMoneyDisplay('160.50', 'INR')).toContain('160.50');
    expect(formatMoneyDisplay('24.50', 'USD')).toContain('24.50');
  });

  it('slugifies menu category/item names and exposes Phase 04 enums cleanly', () => {
    expect(slugifyMenuName('Classic Cold Coffee — Iced!')).toBe('classic-cold-coffee-iced');
    expect(DIETARY_TYPES).toContain('NOT_APPLICABLE');
    expect(AVAILABILITY_STATUSES).toEqual(['AVAILABLE', 'OUT_OF_STOCK', 'TEMPORARILY_UNAVAILABLE']);
    expect(SOCIAL_PLATFORMS).toContain('WHATSAPP');
  });

  it('protects Phase 04 admin menu routes and owner dashboard menu/social routes in proxy.ts', async () => {
    const { proxy } = await import('../src/proxy');

    for (const protectedPath of [
      '/admin/businesses/biz-1/menu',
      '/admin/businesses/biz-1/social-media',
      '/dashboard/menu',
      '/dashboard/social-media',
    ]) {
      const req = new NextRequest(`http://localhost:3000${protectedPath}`);
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain('/login');
    }
  });
});
