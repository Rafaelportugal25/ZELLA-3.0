import { differenceInCalendarDays } from 'date-fns';

import type { Quote, WeekTotals } from '@/services/types';
import type { Activity } from '@/types/models';

import { copy } from './copy';
import { formatDuration } from './format';

const totals = (activities: Activity[]): WeekTotals => ({
  steps: activities.reduce((sum, a) => sum + (a.steps ?? 0), 0),
  hours: activities.reduce((sum, a) => sum + a.durationSec / 3600, 0),
  workouts: activities.length,
});

/** What the Pulse tells about the person: both weeks and the running pace of the last 30 days. */
export function myNumbers(
  mine: Activity[],
  now: Date,
): { week: WeekTotals; previousWeek: WeekTotals; pace?: Quote } {
  const between = (from: number, to: number) =>
    mine.filter((a) => {
      const days = differenceInCalendarDays(now, new Date(a.startedAt));
      return days >= from && days < to;
    });
  const paceOf = (list: Activity[]) => {
    const runs = list.filter((a) => a.sport === 'run' && a.distanceKm);
    const km = runs.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0);
    return km > 0 ? runs.reduce((sum, a) => sum + a.durationSec, 0) / km : null;
  };
  const current = paceOf(between(0, 30));
  const before = paceOf(between(30, 60));
  const change = current && before ? Math.round(current - before) : 0;
  return {
    week: totals(between(0, 7)),
    previousWeek: totals(between(7, 14)),
    pace: current
      ? {
          id: 'my-pace',
          label: copy.pulse.quotes.myPace,
          value: `${formatDuration(current)} /km`,
          change: change
            ? {
                text: formatDuration(Math.abs(change)),
                direction: change < 0 ? 'down' : 'up',
                // A lower pace is a faster one.
                isGood: change < 0,
              }
            : undefined,
        }
      : undefined,
  };
}
