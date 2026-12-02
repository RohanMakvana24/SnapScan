import { DAYS_OF_WEEK, type ApiErrorDetail, type DayOfWeek } from '@snapscan/shared';
import { z } from 'zod';

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;
const MINUTES_PER_DAY = 24 * 60;
const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;
const MAX_PERIODS_PER_DAY = 5;

export const businessHourSlotSchema = z
  .object({
    dayOfWeek: z.enum(DAYS_OF_WEEK),
    isClosed: z.boolean().default(false),
    openingTime: z
      .string()
      .regex(TIME_24H_REGEX, 'Opening time must use 24-hour HH:MM format')
      .nullable()
      .optional()
      .transform((val) => (val === undefined ? null : val)),
    closingTime: z
      .string()
      .regex(TIME_24H_REGEX, 'Closing time must use 24-hour HH:MM format')
      .nullable()
      .optional()
      .transform((val) => (val === undefined ? null : val)),
    closesNextDay: z.boolean().default(false),
    sortOrder: z.number().int().min(0).max(20).optional(),
  })
  .strict();

export type BusinessHourInputSlot = z.infer<typeof businessHourSlotSchema>;

export interface NormalizedBusinessHourSlot {
  dayOfWeek: DayOfWeek;
  openingTime: string | null;
  closingTime: string | null;
  closesNextDay: boolean;
  isClosed: boolean;
  sortOrder: number;
}

function parseTimeToMinutes(time: string): number {
  const [hoursStr, minutesStr] = time.split(':');
  return Number(hoursStr) * 60 + Number(minutesStr);
}

export function normalizeAndValidateWeeklyHours(slots: BusinessHourInputSlot[]): {
  normalized: NormalizedBusinessHourSlot[];
  errors: ApiErrorDetail[];
} {
  const errors: ApiErrorDetail[] = [];

  if (slots.length === 0) {
    return {
      normalized: [],
      errors: [{ field: 'hours', message: 'Provide opening hours configuration for the week' }],
    };
  }

  const byDay = new Map<DayOfWeek, Array<BusinessHourInputSlot & { originalIndex: number }>>();
  for (const day of DAYS_OF_WEEK) {
    byDay.set(day, []);
  }

  slots.forEach((slot, index) => {
    byDay.get(slot.dayOfWeek)?.push({ ...slot, originalIndex: index });
  });

  const normalized: NormalizedBusinessHourSlot[] = [];
  const weekIntervals: Array<{
    dayOfWeek: DayOfWeek;
    startMin: number;
    endMin: number;
    label: string;
    fieldPath: string;
  }> = [];

  DAYS_OF_WEEK.forEach((day, dayIdx) => {
    const daySlots = byDay.get(day) ?? [];
    if (daySlots.length === 0) {
      errors.push({
        field: 'hours',
        message: `Missing opening hours entry for ${day}`,
      });
      return;
    }

    if (daySlots.length > MAX_PERIODS_PER_DAY) {
      errors.push({
        field: `hours.${day}`,
        message: `${day} cannot exceed ${MAX_PERIODS_PER_DAY} opening periods`,
      });
      return;
    }

    const closedSlots = daySlots.filter((s) => s.isClosed);
    const openSlots = daySlots.filter((s) => !s.isClosed);

    if (closedSlots.length > 0 && openSlots.length > 0) {
      errors.push({
        field: `hours.${day}`,
        message: `${day} cannot be marked closed while also containing open time periods`,
      });
      return;
    }

    if (closedSlots.length > 1) {
      errors.push({
        field: `hours.${day}`,
        message: `${day} may only have one closed marker`,
      });
      return;
    }

    if (closedSlots.length === 1) {
      const closedSlot = closedSlots[0]!;
      const fieldPath = `hours[${closedSlot.originalIndex}]`;
      if (closedSlot.openingTime !== null || closedSlot.closingTime !== null) {
        errors.push({
          field: fieldPath,
          message: `Closed day ${day} must not specify opening or closing times`,
        });
      }
      if (closedSlot.closesNextDay) {
        errors.push({
          field: fieldPath,
          message: `Closed day ${day} cannot mark closesNextDay=true`,
        });
      }

      normalized.push({
        dayOfWeek: day,
        openingTime: null,
        closingTime: null,
        closesNextDay: false,
        isClosed: true,
        sortOrder: 0,
      });
      return;
    }

    const parsedOpenSlots: Array<{
      slot: (typeof openSlots)[number];
      openMin: number;
      closeMin: number;
      durationEndMin: number;
    }> = [];

    for (const slot of openSlots) {
      const fieldPath = `hours[${slot.originalIndex}]`;
      if (!slot.openingTime || !slot.closingTime) {
        errors.push({
          field: fieldPath,
          message: `${day} open period requires both openingTime and closingTime`,
        });
        continue;
      }

      const openMin = parseTimeToMinutes(slot.openingTime);
      const closeMin = parseTimeToMinutes(slot.closingTime);

      if (!slot.closesNextDay) {
        if (closeMin <= openMin) {
          errors.push({
            field: fieldPath,
            message: `${day} (${slot.openingTime}-${slot.closingTime}): closing time must be later than opening time unless closesNextDay is enabled`,
          });
          continue;
        }
        parsedOpenSlots.push({ slot, openMin, closeMin, durationEndMin: closeMin });
      } else {
        if (closeMin >= openMin) {
          errors.push({
            field: fieldPath,
            message: `${day} (${slot.openingTime}-${slot.closingTime}): overnight closing time must be earlier in the clock day than opening time`,
          });
          continue;
        }
        parsedOpenSlots.push({
          slot,
          openMin,
          closeMin,
          durationEndMin: MINUTES_PER_DAY + closeMin,
        });
      }
    }

    parsedOpenSlots.sort((a, b) => a.openMin - b.openMin || a.durationEndMin - b.durationEndMin);

    parsedOpenSlots.forEach((entry, periodIdx) => {
      const absStart = dayIdx * MINUTES_PER_DAY + entry.openMin;
      const absEnd = dayIdx * MINUTES_PER_DAY + entry.durationEndMin;
      const label = `${day} ${entry.slot.openingTime}-${entry.slot.closingTime}${entry.slot.closesNextDay ? ' (+1d)' : ''}`;
      const fieldPath = `hours[${entry.slot.originalIndex}]`;

      if (absEnd > MINUTES_PER_WEEK) {
        weekIntervals.push({
          dayOfWeek: day,
          startMin: absStart,
          endMin: MINUTES_PER_WEEK,
          label,
          fieldPath,
        });
        weekIntervals.push({
          dayOfWeek: day,
          startMin: 0,
          endMin: absEnd - MINUTES_PER_WEEK,
          label,
          fieldPath,
        });
      } else {
        weekIntervals.push({
          dayOfWeek: day,
          startMin: absStart,
          endMin: absEnd,
          label,
          fieldPath,
        });
      }

      normalized.push({
        dayOfWeek: day,
        openingTime: entry.slot.openingTime,
        closingTime: entry.slot.closingTime,
        closesNextDay: entry.slot.closesNextDay,
        isClosed: false,
        sortOrder: periodIdx,
      });
    });
  });

  if (errors.length > 0) {
    return { normalized, errors };
  }

  // Verify no two periods overlap anywhere across the cyclical 7-day timeline.
  weekIntervals.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  for (let i = 1; i < weekIntervals.length; i += 1) {
    const prev = weekIntervals[i - 1]!;
    const curr = weekIntervals[i]!;
    if (curr.startMin < prev.endMin) {
      errors.push({
        field: curr.fieldPath,
        message: `Overlapping business hours detected between ${prev.label} and ${curr.label}`,
      });
    }
  }

  return { normalized, errors };
}

export const updateBusinessHoursBodySchema = z
  .object({
    hours: z.array(businessHourSlotSchema).min(7, 'Weekly hours must cover all 7 days'),
  })
  .strict();
