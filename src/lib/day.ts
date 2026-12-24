import { differenceInCalendarDays, startOfWeek } from 'date-fns';

import type { Activity } from '@/types/models';

export type Band = 'good' | 'warn' | 'bad';

/** Recovery bands of APP.md, 5.5: 67 and up, 34 to 66, 33 and below. */
export const recoveryBand = (value: number): Band =>
  value >= 67 ? 'good' : value >= 34 ? 'warn' : 'bad';

export const greetingFor = (now: Date) => {
  const hour = now.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  return hour >= 12 && hour < 18 ? 'afternoon' : 'evening';
};

/** Minutes trained on each day of this week, Monday first, and which one is today. */
export function weekMinutes(activities: Activity[], now: Date) {
  const monday = startOfWeek(now, { weekStartsOn: 1 });
  const minutes = Array.from({ length: 7 }, () => 0);
  for (const { startedAt, durationSec } of activities) {
    const day = differenceInCalendarDays(new Date(startedAt), monday);
    if (day >= 0 && day < 7) minutes[day] += durationSec / 60;
  }
  return { minutes, today: differenceInCalendarDays(now, monday) };
}
