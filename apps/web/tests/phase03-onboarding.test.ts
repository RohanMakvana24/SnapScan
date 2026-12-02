import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { DAYS_OF_WEEK, isReservedBusinessSlug, slugifyBusinessName } from '@snapscan/shared';

process.env.NEXT_PUBLIC_APP_NAME = 'SnapScan';
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
process.env.NEXT_PUBLIC_API_URL = 'http://localhost:5000/api/v1';

describe('Phase 03 frontend helpers, hours validation, media URL resolution & route guards', () => {
  it('generates safe lowercase slugs and identifies reserved SnapScan slugs', () => {
    expect(slugifyBusinessName("TeaStreet's Espresso & Co.")).toBe('teastreets-espresso-co');
    expect(slugifyBusinessName('   JOIE   Salon — Bandra!  ')).toBe('joie-salon-bandra');

    for (const reserved of ['admin', 'dashboard', 'login', 'api', 'b', 'uploads']) {
      expect(isReservedBusinessSlug(reserved)).toBe(true);
    }
    expect(isReservedBusinessSlug('malabar-roasters')).toBe(false);
  });

  it('validates weekly schedule split shifts, overnight closesNextDay, and cross-midnight overlaps', async () => {
    const {
      createDefaultEditableSchedule,
      fromHourDtosToEditableSchedule,
      toApiHoursPayload,
      validateEditableScheduleClient,
    } = await import('../src/components/shared/weekly-hours-utils');

    const schedule = createDefaultEditableSchedule();
    expect(validateEditableScheduleClient(schedule)).toEqual([]);

    // Valid split shift + Saturday overnight closing at 02:00 Sunday morning
    schedule.FRIDAY = {
      dayOfWeek: 'FRIDAY',
      isClosed: false,
      periods: [
        { openingTime: '09:00', closingTime: '14:00', closesNextDay: false },
        { openingTime: '17:00', closingTime: '23:00', closesNextDay: false },
      ],
    };
    schedule.SATURDAY = {
      dayOfWeek: 'SATURDAY',
      isClosed: false,
      periods: [{ openingTime: '21:00', closingTime: '02:00', closesNextDay: true }],
    };
    expect(validateEditableScheduleClient(schedule)).toEqual([]);

    // Contiguous Sunday 22:00->02:00 + Monday 02:00->12:00 is allowed
    schedule.SUNDAY = {
      dayOfWeek: 'SUNDAY',
      isClosed: false,
      periods: [{ openingTime: '22:00', closingTime: '02:00', closesNextDay: true }],
    };
    schedule.MONDAY = {
      dayOfWeek: 'MONDAY',
      isClosed: false,
      periods: [{ openingTime: '02:00', closingTime: '12:00', closesNextDay: false }],
    };
    expect(validateEditableScheduleClient(schedule)).toEqual([]);

    // Overlapping Sunday overnight 22:00->02:30 with Monday 02:00->12:00 is caught
    schedule.SUNDAY.periods[0]!.closingTime = '02:30';
    expect(validateEditableScheduleClient(schedule).some((e) => /overlapping/i.test(e))).toBe(true);

    // Fix Sunday and verify DTO round-trip preserves all 7 days
    schedule.SUNDAY = {
      dayOfWeek: 'SUNDAY',
      isClosed: true,
      periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
    };
    const apiPayload = toApiHoursPayload(schedule);
    expect(apiPayload.some((slot) => slot.dayOfWeek === 'SATURDAY' && slot.closesNextDay)).toBe(
      true,
    );

    const roundTripped = fromHourDtosToEditableSchedule(
      apiPayload.map((slot, idx) => ({ ...slot, id: `h-${idx}` })),
    );
    for (const day of DAYS_OF_WEEK) {
      expect(roundTripped[day]).toBeDefined();
    }
  });

  it('resolves local media URLs against NEXT_PUBLIC_API_URL origin and leaves R2 URLs untouched', async () => {
    const { buildPublicBusinessUrl, resolveMediaAssetUrl } = await import('../src/lib/media-url');

    expect(resolveMediaAssetUrl('/api/v1/media/abc-123/content')).toBe(
      'http://localhost:5000/api/v1/media/abc-123/content',
    );
    expect(resolveMediaAssetUrl('https://cdn.snapscan.app/businesses/1/logo/a.webp')).toBe(
      'https://cdn.snapscan.app/businesses/1/logo/a.webp',
    );
    expect(resolveMediaAssetUrl(null)).toBeNull();
    expect(buildPublicBusinessUrl('kochi-brew')).toBe('http://localhost:3000/b/kochi-brew');
  });

  it('keeps /b/[slug] public while redirecting unauthenticated requests from /admin/businesses and /admin/owners', async () => {
    const { proxy } = await import('../src/proxy');

    const publicReq = new NextRequest('http://localhost:3000/b/kochi-brew');
    const publicRes = await proxy(publicReq);
    expect(publicRes.headers.get('location')).toBeNull();

    for (const protectedRoute of ['/admin/businesses', '/admin/businesses/new', '/admin/owners']) {
      const req = new NextRequest(`http://localhost:3000${protectedRoute}`);
      const res = await proxy(req);
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toContain(
        `/login?next=${encodeURIComponent(protectedRoute)}`,
      );
    }
  });
});
