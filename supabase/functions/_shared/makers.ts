/*
 * What Whoop and Oura answer, turned into days. Pure, so that it is tested without a network
 * (tests/unit/makers.test.ts). A night belongs to the day the person wakes up.
 */

export type Maker = 'whoop' | 'oura';
export interface Day {
  day: string;
  recovery?: number;
  sleepHours?: number;
  sleepQuality?: number;
  hrv?: number;
  restingHr?: number;
  strain?: number;
}

export interface WhoopRecovery {
  cycle_id: number;
  sleep_id: string;
  score_state: string;
  score?: { recovery_score?: number; resting_heart_rate?: number; hrv_rmssd_milli?: number };
}
export interface WhoopSleep {
  id: string;
  end: string;
  timezone_offset: string;
  nap: boolean;
  score_state: string;
  score?: {
    stage_summary?: {
      total_light_sleep_time_milli?: number;
      total_slow_wave_sleep_time_milli?: number;
      total_rem_sleep_time_milli?: number;
    };
    sleep_performance_percentage?: number;
  };
}
export interface WhoopCycle {
  id: number;
  score_state: string;
  score?: { strain?: number };
}
export interface OuraSleep {
  day: string;
  type: string;
  average_hrv?: number | null;
  lowest_heart_rate?: number | null;
  total_sleep_duration?: number | null;
}
export interface OuraScore {
  day: string;
  score?: number | null;
}

const HOUR_MS = 3_600_000;
const within = (value: number | null | undefined, from: number, to: number, decimals = 0) =>
  typeof value === 'number' && value >= from && value <= to
    ? Number(value.toFixed(decimals))
    : undefined;

/** The date on the wall of who woke up. The offset comes as "-03:00", or "Z". */
export function localDay(moment: string, offset: string) {
  const [, sign, hours, minutes] = /^([+-])(\d\d):?(\d\d)$/.exec(offset) ?? [];
  const shift = sign ? (sign === '-' ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) : 0;
  return new Date(Date.parse(moment) + shift * 60_000).toISOString().slice(0, 10);
}

const isEmpty = ({ day: _, ...rest }: Day) => Object.values(rest).every((v) => v === undefined);
const sorted = (days: Map<string, Day>) =>
  [...days.values()].filter((day) => !isEmpty(day)).sort((a, b) => a.day.localeCompare(b.day));

export function whoopDays(data: {
  recoveries: WhoopRecovery[];
  sleeps: WhoopSleep[];
  cycles: WhoopCycle[];
}): Day[] {
  const days = new Map<string, Day>();
  const dayOfSleep = new Map<string, string>();
  for (const sleep of data.sleeps) {
    if (sleep.nap) continue;
    const day = localDay(sleep.end, sleep.timezone_offset);
    dayOfSleep.set(sleep.id, day);
    if (sleep.score_state !== 'SCORED') continue;
    const stages = sleep.score?.stage_summary;
    const asleep =
      stages &&
      (stages.total_light_sleep_time_milli ?? 0) +
        (stages.total_slow_wave_sleep_time_milli ?? 0) +
        (stages.total_rem_sleep_time_milli ?? 0);
    const hours = within(asleep && asleep / HOUR_MS, 0.1, 24, 2);
    const known = days.get(day);
    // Two long sleeps in a day: the longest is the night.
    if (known?.sleepHours !== undefined && known.sleepHours >= (hours ?? 0)) continue;
    days.set(day, {
      ...known,
      day,
      sleepHours: hours,
      sleepQuality: within(sleep.score?.sleep_performance_percentage, 0, 100),
    });
  }
  const strainOf = new Map(
    data.cycles.map(({ id, score_state, score }) => [
      id,
      score_state === 'SCORED' ? within(score?.strain, 0, 21, 1) : undefined,
    ]),
  );
  for (const { cycle_id, sleep_id, score_state, score } of data.recoveries) {
    const day = dayOfSleep.get(sleep_id);
    if (!day) continue;
    const isScored = score_state === 'SCORED';
    days.set(day, {
      ...days.get(day),
      day,
      strain: strainOf.get(cycle_id),
      recovery: isScored ? within(score?.recovery_score, 0, 100) : undefined,
      restingHr: isScored ? within(score?.resting_heart_rate, 20, 200) : undefined,
      hrv: isScored ? within(score?.hrv_rmssd_milli, 1, 400) : undefined,
    });
  }
  return sorted(days);
}

/** What Oura calls readiness is what the app calls recovery. */
export function ouraDays(data: {
  sleeps: OuraSleep[];
  readiness: OuraScore[];
  scores: OuraScore[];
}): Day[] {
  const days = new Map<string, Day>();
  const add = (day: string, more: Partial<Day>) =>
    days.set(day, { ...days.get(day), day, ...more });
  for (const sleep of data.sleeps) {
    if (sleep.type !== 'long_sleep') continue;
    const hours = within((sleep.total_sleep_duration ?? 0) / 3600, 0.1, 24, 2);
    if ((days.get(sleep.day)?.sleepHours ?? -1) >= (hours ?? 0)) continue;
    add(sleep.day, {
      sleepHours: hours,
      hrv: within(sleep.average_hrv, 1, 400),
      restingHr: within(sleep.lowest_heart_rate, 20, 200),
    });
  }
  for (const { day, score } of data.readiness) add(day, { recovery: within(score, 0, 100) });
  for (const { day, score } of data.scores) add(day, { sleepQuality: within(score, 0, 100) });
  return sorted(days);
}
