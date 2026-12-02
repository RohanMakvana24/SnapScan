'use client';

import { AlertCircle, Copy, Moon, Plus, Trash2 } from 'lucide-react';
import { DAYS_OF_WEEK, type DayOfWeek } from '@snapscan/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import {
  DAY_LABELS,
  type EditableDaySchedule,
  type EditableWeeklySchedule,
  validateEditableScheduleClient,
} from './weekly-hours-utils';

export function WeeklyHoursEditor({
  schedule,
  onChange,
  serverErrors,
}: {
  schedule: EditableWeeklySchedule;
  onChange: (next: EditableWeeklySchedule) => void;
  serverErrors?: string[];
}) {
  const validationErrors = validateEditableScheduleClient(schedule);
  const allErrors = Array.from(new Set([...validationErrors, ...(serverErrors ?? [])]));

  const updateDay = (
    day: DayOfWeek,
    updater: (curr: EditableDaySchedule) => EditableDaySchedule,
  ) => {
    onChange({
      ...schedule,
      [day]: updater(schedule[day]),
    });
  };

  const copyMondayToWeekdays = () => {
    const mon = schedule.MONDAY;
    const next = { ...schedule };
    (['TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY'] as const).forEach((day) => {
      next[day] = {
        dayOfWeek: day,
        isClosed: mon.isClosed,
        periods: mon.periods.map((p) => ({ ...p })),
      };
    });
    onChange(next);
  };

  const applyStandardPreset = () => {
    const next = { ...schedule };
    DAYS_OF_WEEK.forEach((day) => {
      next[day] = {
        dayOfWeek: day,
        isClosed: day === 'SUNDAY',
        periods: [
          {
            openingTime: '09:00',
            closingTime: day === 'SATURDAY' ? '23:00' : '22:00',
            closesNextDay: false,
          },
        ],
      };
    });
    onChange(next);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Configure split shifts (lunch/dinner breaks), closed days, and overnight service (+1 day).
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={copyMondayToWeekdays}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy Mon to Weekdays
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={applyStandardPreset}>
            Reset Standard 9–10
          </Button>
        </div>
      </div>

      {allErrors.length > 0 ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-[var(--status-error-bg)] p-3 text-xs text-[var(--status-error)]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <ul className="space-y-1">
              {allErrors.map((err) => (
                <li key={err}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="divide-y divide-border rounded-xl border border-border bg-card">
        {DAYS_OF_WEEK.map((day) => {
          const dayState = schedule[day];
          return (
            <div key={day} className="space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-24 text-sm font-semibold text-foreground">
                    {DAY_LABELS[day]}
                  </span>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={!dayState.isClosed}
                      aria-label={`Toggle ${DAY_LABELS[day]} open`}
                      onCheckedChange={(open) =>
                        updateDay(day, (curr) => ({
                          ...curr,
                          isClosed: !open,
                          periods:
                            curr.periods.length > 0
                              ? curr.periods
                              : [
                                  {
                                    openingTime: '09:00',
                                    closingTime: '22:00',
                                    closesNextDay: false,
                                  },
                                ],
                        }))
                      }
                    />
                    <span className="text-xs font-medium text-muted-foreground">
                      {dayState.isClosed ? 'Closed' : 'Open'}
                    </span>
                  </div>
                </div>

                {!dayState.isClosed && dayState.periods.length < 5 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      updateDay(day, (curr) => ({
                        ...curr,
                        periods: [
                          ...curr.periods,
                          { openingTime: '17:00', closingTime: '22:00', closesNextDay: false },
                        ],
                      }))
                    }
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Shift
                  </Button>
                ) : null}
              </div>

              {!dayState.isClosed ? (
                <div className="space-y-2.5 sm:pl-27">
                  {dayState.periods.map((period, idx) => (
                    <div
                      key={`${day}-${idx}`}
                      className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-muted/25 p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          aria-label={`${DAY_LABELS[day]} shift ${idx + 1} open time`}
                          value={period.openingTime}
                          onChange={(event) => {
                            const val = event.target.value;
                            updateDay(day, (curr) => ({
                              ...curr,
                              periods: curr.periods.map((p, pIdx) =>
                                pIdx === idx ? { ...p, openingTime: val } : p,
                              ),
                            }));
                          }}
                          className="h-9 w-32"
                        />
                        <span className="text-xs text-muted-foreground">to</span>
                        <Input
                          type="time"
                          aria-label={`${DAY_LABELS[day]} shift ${idx + 1} close time`}
                          value={period.closingTime}
                          onChange={(event) => {
                            const val = event.target.value;
                            updateDay(day, (curr) => ({
                              ...curr,
                              periods: curr.periods.map((p, pIdx) =>
                                pIdx === idx ? { ...p, closingTime: val } : p,
                              ),
                            }));
                          }}
                          className="h-9 w-32"
                        />
                      </div>

                      <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground">
                        <input
                          type="checkbox"
                          checked={period.closesNextDay}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            updateDay(day, (curr) => ({
                              ...curr,
                              periods: curr.periods.map((p, pIdx) =>
                                pIdx === idx ? { ...p, closesNextDay: checked } : p,
                              ),
                            }));
                          }}
                          className="accent-primary"
                        />
                        <Moon className="h-3 w-3" aria-hidden="true" />
                        <span>Closes next day</span>
                      </label>

                      {dayState.periods.length > 1 ? (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          aria-label={`Remove ${DAY_LABELS[day]} shift ${idx + 1}`}
                          onClick={() =>
                            updateDay(day, (curr) => ({
                              ...curr,
                              periods: curr.periods.filter((_, pIdx) => pIdx !== idx),
                            }))
                          }
                          className="h-8 w-8 text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
