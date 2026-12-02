import { DAYS_OF_WEEK, type BusinessHourDto, type DayOfWeek } from '@snapscan/shared';

export interface EditableHourPeriod {
  openingTime: string;
  closingTime: string;
  closesNextDay: boolean;
}

export interface EditableDaySchedule {
  dayOfWeek: DayOfWeek;
  isClosed: boolean;
  periods: EditableHourPeriod[];
}

export type EditableWeeklySchedule = Record<DayOfWeek, EditableDaySchedule>;

export const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Mon',
  TUESDAY: 'Tue',
  WEDNESDAY: 'Wed',
  THURSDAY: 'Thu',
  FRIDAY: 'Fri',
  SATURDAY: 'Sat',
  SUNDAY: 'Sun',
};

export function createDefaultEditableSchedule(): EditableWeeklySchedule {
  return {
    MONDAY: {
      dayOfWeek: 'MONDAY',
      isClosed: false,
      periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
    },
    TUESDAY: {
      dayOfWeek: 'TUESDAY',
      isClosed: false,
      periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
    },
    WEDNESDAY: {
      dayOfWeek: 'WEDNESDAY',
      isClosed: false,
      periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
    },
    THURSDAY: {
      dayOfWeek: 'THURSDAY',
      isClosed: false,
      periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
    },
    FRIDAY: {
      dayOfWeek: 'FRIDAY',
      isClosed: false,
      periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
    },
    SATURDAY: {
      dayOfWeek: 'SATURDAY',
      isClosed: false,
      periods: [{ openingTime: '09:00', closingTime: '23:00', closesNextDay: false }],
    },
    SUNDAY: {
      dayOfWeek: 'SUNDAY',
      isClosed: true,
      periods: [{ openingTime: '10:00', closingTime: '21:00', closesNextDay: false }],
    },
  };
}

export function fromHourDtosToEditableSchedule(
  hours: ReadonlyArray<
    Pick<
      BusinessHourDto,
      'dayOfWeek' | 'openingTime' | 'closingTime' | 'closesNextDay' | 'isClosed' | 'sortOrder'
    >
  >,
): EditableWeeklySchedule {
  const base = createDefaultEditableSchedule();
  if (hours.length === 0) {
    return base;
  }

  for (const day of DAYS_OF_WEEK) {
    const daySlots = hours
      .filter((h) => h.dayOfWeek === day)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    if (daySlots.length === 0) {
      continue;
    }

    const first = daySlots[0]!;
    if (first.isClosed) {
      base[day] = {
        dayOfWeek: day,
        isClosed: true,
        periods: [{ openingTime: '09:00', closingTime: '22:00', closesNextDay: false }],
      };
    } else {
      base[day] = {
        dayOfWeek: day,
        isClosed: false,
        periods: daySlots.map((slot) => ({
          openingTime: slot.openingTime ?? '09:00',
          closingTime: slot.closingTime ?? '22:00',
          closesNextDay: slot.closesNextDay,
        })),
      };
    }
  }

  return base;
}

export interface ApiHourSlotPayload {
  dayOfWeek: DayOfWeek;
  isClosed: boolean;
  openingTime: string | null;
  closingTime: string | null;
  closesNextDay: boolean;
  sortOrder: number;
}

export function toApiHoursPayload(schedule: EditableWeeklySchedule): ApiHourSlotPayload[] {
  const slots: ApiHourSlotPayload[] = [];
  for (const day of DAYS_OF_WEEK) {
    const dayConfig = schedule[day];
    if (dayConfig.isClosed || dayConfig.periods.length === 0) {
      slots.push({
        dayOfWeek: day,
        isClosed: true,
        openingTime: null,
        closingTime: null,
        closesNextDay: false,
        sortOrder: 0,
      });
    } else {
      dayConfig.periods.forEach((period, index) => {
        slots.push({
          dayOfWeek: day,
          isClosed: false,
          openingTime: period.openingTime,
          closingTime: period.closingTime,
          closesNextDay: period.closesNextDay,
          sortOrder: index,
        });
      });
    }
  }
  return slots;
}

function toMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function validateEditableScheduleClient(schedule: EditableWeeklySchedule): string[] {
  const errors: string[] = [];
  const intervals: Array<{ startMin: number; endMin: number; label: string }> = [];
  const MINUTES_PER_DAY = 1440;
  const MINUTES_PER_WEEK = 7 * MINUTES_PER_DAY;
  const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

  DAYS_OF_WEEK.forEach((day, dayIdx) => {
    const daySchedule = schedule[day];
    if (daySchedule.isClosed) return;

    if (daySchedule.periods.length === 0) {
      errors.push(`${DAY_LABELS[day]}: Add at least one opening period or mark the day closed.`);
      return;
    }

    daySchedule.periods.forEach((period, idx) => {
      if (!TIME_RE.test(period.openingTime) || !TIME_RE.test(period.closingTime)) {
        errors.push(`${DAY_LABELS[day]} slot ${idx + 1}: Enter valid HH:MM times.`);
        return;
      }

      const openMin = toMinutes(period.openingTime);
      const closeMin = toMinutes(period.closingTime);

      let endMin = closeMin;
      if (!period.closesNextDay) {
        if (closeMin <= openMin) {
          errors.push(
            `${DAY_LABELS[day]} (${period.openingTime}–${period.closingTime}): Closing time must be after opening time, or enable "Closes next day".`,
          );
          return;
        }
      } else {
        if (closeMin >= openMin) {
          errors.push(
            `${DAY_LABELS[day]} (${period.openingTime}–${period.closingTime}): Overnight closing time must be earlier than opening time (e.g. 21:00 to 02:00).`,
          );
          return;
        }
        endMin = MINUTES_PER_DAY + closeMin;
      }

      const absStart = dayIdx * MINUTES_PER_DAY + openMin;
      const absEnd = dayIdx * MINUTES_PER_DAY + endMin;
      const label = `${DAY_SHORT_LABELS[day]} ${period.openingTime}–${period.closingTime}${period.closesNextDay ? ' (+1d)' : ''}`;

      if (absEnd > MINUTES_PER_WEEK) {
        intervals.push({ startMin: absStart, endMin: MINUTES_PER_WEEK, label });
        intervals.push({ startMin: 0, endMin: absEnd - MINUTES_PER_WEEK, label });
      } else {
        intervals.push({ startMin: absStart, endMin: absEnd, label });
      }
    });
  });

  intervals.sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin);
  for (let i = 1; i < intervals.length; i += 1) {
    const prev = intervals[i - 1]!;
    const curr = intervals[i]!;
    if (curr.startMin < prev.endMin) {
      errors.push(`Overlapping hours between ${prev.label} and ${curr.label}.`);
    }
  }

  return Array.from(new Set(errors));
}
