import { DAYS_OF_WEEK } from '@snapscan/shared';
import { describe, expect, it } from 'vitest';
import { normalizeAndValidateWeeklyHours } from '../src/modules/business-hours/business-hours.validation';
import { buildStandardWeekHours } from './helpers/test-auth';

describe('Business hours weekly schedule validation', () => {
  it('accepts multiple split periods, overnight hours, and closed days', () => {
    const result = normalizeAndValidateWeeklyHours(buildStandardWeekHours());

    expect(result.errors).toEqual([]);
    expect(result.normalized).toHaveLength(8);
    expect(result.normalized.filter((slot) => slot.dayOfWeek === 'FRIDAY')).toMatchObject([
      { openingTime: '09:00', closingTime: '14:00', sortOrder: 0 },
      { openingTime: '17:00', closingTime: '23:30', sortOrder: 1 },
    ]);
    expect(result.normalized.find((slot) => slot.dayOfWeek === 'SATURDAY')).toMatchObject({
      openingTime: '21:00',
      closingTime: '02:00',
      closesNextDay: true,
    });
  });

  it('rejects missing days in the 7-day schedule', () => {
    const partial = DAYS_OF_WEEK.slice(0, 6).map((day) => ({
      dayOfWeek: day,
      openingTime: '09:00',
      closingTime: '21:00',
      closesNextDay: false,
      isClosed: false,
    }));

    const result = normalizeAndValidateWeeklyHours(partial);
    expect(result.errors.some((e) => e.message.includes('SUNDAY'))).toBe(true);
  });

  it('rejects same-day overlapping opening periods regardless of input order', () => {
    const schedule = [
      ...buildStandardWeekHours().filter((slot) => slot.dayOfWeek !== 'MONDAY'),
      {
        dayOfWeek: 'MONDAY' as const,
        openingTime: '14:00',
        closingTime: '21:00',
        closesNextDay: false,
        isClosed: false,
      },
      {
        dayOfWeek: 'MONDAY' as const,
        openingTime: '09:00',
        closingTime: '15:00',
        closesNextDay: false,
        isClosed: false,
      },
    ];

    const result = normalizeAndValidateWeeklyHours(schedule);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.message).toMatch(/overlapping/i);
  });

  it('rejects cyclical cross-midnight overlap between Sunday overnight and Monday morning', () => {
    const schedule = buildStandardWeekHours().map((slot) => {
      if (slot.dayOfWeek === 'SUNDAY') {
        return {
          dayOfWeek: 'SUNDAY' as const,
          openingTime: '22:00',
          closingTime: '02:30',
          closesNextDay: true,
          isClosed: false,
        };
      }
      if (slot.dayOfWeek === 'MONDAY') {
        return {
          dayOfWeek: 'MONDAY' as const,
          openingTime: '02:00',
          closingTime: '12:00',
          closesNextDay: false,
          isClosed: false,
        };
      }
      return slot;
    });

    const result = normalizeAndValidateWeeklyHours(schedule);
    expect(result.errors.some((e) => /overlapping/i.test(e.message))).toBe(true);
  });

  it('rejects closed days that also specify open hours or time values', () => {
    const schedule = buildStandardWeekHours().map((slot) =>
      slot.dayOfWeek === 'SUNDAY'
        ? {
            dayOfWeek: 'SUNDAY' as const,
            openingTime: '09:00',
            closingTime: null,
            closesNextDay: false,
            isClosed: true,
          }
        : slot,
    );

    const result = normalizeAndValidateWeeklyHours(schedule);
    expect(result.errors.length).toBeGreaterThan(0);
  });
});
