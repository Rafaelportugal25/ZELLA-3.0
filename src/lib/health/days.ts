import { addHours, format } from 'date-fns';

import type { DeviceId, SportId } from '@/types/models';

/** What the store of a phone knows about a day. It never has a recovery score. */
export interface PhoneDay {
  day: string;
  sleepHours?: number;
  hrv?: number;
  restingHr?: number;
}
export interface Span {
  from: Date;
  to: Date;
}
export interface Sample {
  at: Date;
  value: number;
}
export interface PhoneWorkout extends Span {
  sport: SportId;
  /** Without the pauses, when the watch says so. */
  durationSec: number;
  distanceKm?: number;
  calories?: number;
  avgHr?: number;
  maxHr?: number;
}
/** The health store of a phone: Apple Health or Health Connect. */
export interface PhoneStore {
  id: Extract<DeviceId, 'apple_health' | 'health_connect'>;
  /** `update`: the phone needs a newer Health Connect. */
  state: () => Promise<'ready' | 'update' | 'missing'>;
  /** Asks to read. False when the person said no, where the system tells. */
  ask: () => Promise<boolean>;
  /** How far back it lets an app read, in days. */
  maxDays: number;
  /** Null when nothing can be told: what the server already has must not be erased for that. */
  days: (since: Date) => Promise<PhoneDay[] | null>;
  workouts: (since: Date) => Promise<PhoneWorkout[]>;
}

const HOUR_MS = 3_600_000;
/** A night belongs to the day the person wakes up, so from 18h on it is already the next one. */
const dayOf = (moment: Date) => format(addHours(moment, 6), 'yyyy-MM-dd');
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;
const within = (value: number | undefined, from: number, to: number) =>
  value !== undefined && value >= from && value <= to ? value : undefined;

/** Two watches on the same night, or one that writes twice, do not make it longer. */
export function joinSpans(spans: Span[]): Span[] {
  const joined: Span[] = [];
  for (const span of [...spans].sort((a, b) => a.from.getTime() - b.from.getTime())) {
    const last = joined.at(-1);
    if (span.to <= span.from) continue;
    if (last && span.from <= last.to) {
      if (span.to > last.to) last.to = span.to;
    } else joined.push({ ...span });
  }
  return joined;
}

function byDay<T>(items: T[], when: (item: T) => Date) {
  const days = new Map<string, T[]>();
  for (const item of items) {
    const day = dayOf(when(item));
    days.set(day, [...(days.get(day) ?? []), item]);
  }
  return days;
}

export function phoneDays({
  asleep,
  hrv,
  restingHr,
}: {
  asleep: Span[];
  /** Milliseconds. */
  hrv: Sample[];
  restingHr: Sample[];
}): PhoneDay[] {
  const sleep = byDay(joinSpans(asleep), ({ to }) => to);
  const variability = byDay(hrv, ({ at }) => at);
  // The resting rate is about the whole day it is written on.
  const resting = new Map<string, number[]>();
  for (const { at, value } of restingHr) {
    const day = format(at, 'yyyy-MM-dd');
    resting.set(day, [...(resting.get(day) ?? []), value]);
  }
  const days = [...new Set([...sleep.keys(), ...variability.keys(), ...resting.keys()])].sort();
  return days
    .map((day): PhoneDay => {
      const nights = sleep.get(day) ?? [];
      const all = variability.get(day) ?? [];
      // Awake, the variability goes up and down with everything: the night is what compares.
      const atNight = all.filter(({ at }) => nights.some(({ from, to }) => at >= from && at <= to));
      const samples = atNight.length > 0 ? atNight : all;
      const hours =
        nights.reduce((sum, n) => sum + (n.to.getTime() - n.from.getTime()), 0) / HOUR_MS;
      const beats = resting.get(day);
      return {
        day,
        sleepHours: within(Number(hours.toFixed(2)), 0.1, 24),
        hrv: samples.length
          ? within(Math.round(mean(samples.map(({ value }) => value))), 1, 400)
          : undefined,
        restingHr: beats && within(Math.round(mean(beats)), 20, 200),
      };
    })
    .filter(
      ({ sleepHours, hrv: v, restingHr: r }) =>
        sleepHours !== undefined || v !== undefined || r !== undefined,
    );
}

/** The same workout written by the watch and by an app, or already on the profile, counts once. */
export function newWorkouts(found: PhoneWorkout[], known: Span[]): PhoneWorkout[] {
  const taken = [...known];
  const kept: PhoneWorkout[] = [];
  // The one that knows more stays.
  const detail = (w: PhoneWorkout) =>
    [w.distanceKm, w.avgHr, w.calories].filter((v) => v !== undefined).length;
  for (const workout of [...found].sort((a, b) => detail(b) - detail(a))) {
    if (workout.durationSec < 60 || taken.some((t) => t.from < workout.to && workout.from < t.to)) {
      continue;
    }
    taken.push(workout);
    kept.push(workout);
  }
  return kept.sort((a, b) => b.from.getTime() - a.from.getTime());
}
