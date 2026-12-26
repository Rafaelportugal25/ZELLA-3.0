import type { HealthDay, PlannedWorkout } from '@/types/models';

import { minutesOf } from './library';

export interface PlanAdvice {
  /** Extra water for today's session, in ml. Null on rest days. */
  water: { from: number; to: number } | null;
  sleepHours: number;
  sleepReason: 'normal' | 'recovery' | 'hard';
}

const toFifty = (ml: number) => Math.round(ml / 50) * 50;

/** Water and sleep for today: 500 to 750 ml per hour of training, and more sleep when needed. */
export function adviceFor(workout: PlannedWorkout | null, today?: HealthDay): PlanAdvice {
  const hours = minutesOf(workout) / 60;
  const water = workout ? { from: toFifty(hours * 500), to: toFifty(hours * 750) } : null;
  if (today?.recovery !== undefined && today.recovery <= 66)
    return { water, sleepHours: 9, sleepReason: 'recovery' };
  if (workout && workout.zone >= 4) return { water, sleepHours: 8.5, sleepReason: 'hard' };
  return { water, sleepHours: 8, sleepReason: 'normal' };
}
