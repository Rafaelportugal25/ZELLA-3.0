import { minutesOf } from '@/ai';
import { sports } from '@/data/sports';
import type { PlanDay, PlannedWorkout } from '@/types/models';

import { copy } from './copy';

export { minutesOf };

/** "55 min", "1 h", "4 h 20" */
export function hoursText(minutes: number): string {
  const whole = Math.round(minutes);
  if (whole < 60) return `${whole} min`;
  const rest = whole % 60;
  return `${Math.floor(whole / 60)} h${rest > 0 ? ` ${String(rest).padStart(2, '0')}` : ''}`;
}

/** What was trained, or the planned time when the day was only marked as done. */
export const doneMinutes = (day: PlanDay) =>
  day.trained?.minutes ?? (day.status === 'done' ? minutesOf(day.workout) : 0);

export function weekLoad(days: PlanDay[]) {
  return days.reduce(
    (sum, day) => ({
      done: sum.done + doneMinutes(day),
      planned: sum.planned + minutesOf(day.workout),
    }),
    { done: 0, planned: 0 },
  );
}

/** "Hyrox · 55 min · Zona 4" */
export const workoutLine = (workout: PlannedWorkout) =>
  [sports[workout.sport].name, hoursText(minutesOf(workout)), copy.day.zone(workout.zone)].join(
    ' · ',
  );

/** "Intervalado de estações · Zona 4 · 55 min", or rest. */
export const shortLine = (workout: PlannedWorkout | null) =>
  workout
    ? [workout.title, copy.day.zone(workout.zone), hoursText(minutesOf(workout))].join(' · ')
    : copy.plan.rest;
