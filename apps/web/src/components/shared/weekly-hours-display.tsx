import { DAYS_OF_WEEK, type BusinessHourDto } from '@snapscan/shared';
import { DAY_LABELS } from './weekly-hours-utils';

export function WeeklyHoursDisplay({
  hours,
  compact = false,
}: {
  hours: ReadonlyArray<
    Pick<
      BusinessHourDto,
      'dayOfWeek' | 'openingTime' | 'closingTime' | 'closesNextDay' | 'isClosed' | 'sortOrder'
    >
  >;
  compact?: boolean;
}) {
  return (
    <dl className="divide-y divide-border/70 text-sm">
      {DAYS_OF_WEEK.map((day) => {
        const daySlots = hours
          .filter((slot) => slot.dayOfWeek === day)
          .sort((a, b) => a.sortOrder - b.sortOrder);

        return (
          <div
            key={day}
            className={`flex items-start justify-between gap-4 ${compact ? 'py-2 text-xs' : 'py-2.5'}`}
          >
            <dt className="font-medium text-foreground">{DAY_LABELS[day]}</dt>
            <dd className="text-right text-muted-foreground tabular-nums">
              {daySlots.length === 0 || daySlots[0]?.isClosed ? (
                <span className="text-muted-foreground">Closed</span>
              ) : (
                <div className="space-y-0.5">
                  {daySlots.map((slot, index) => (
                    <div key={`${day}-${index}`}>
                      {slot.openingTime} – {slot.closingTime}
                      {slot.closesNextDay ? (
                        <span className="ml-1 rounded bg-muted px-1 py-0.5 text-[10px] font-medium">
                          +1d
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
