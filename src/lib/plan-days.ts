import { differenceInCalendarDays, format, startOfWeek } from 'date-fns';

import { adjustForRecovery, adviceFor, generatePlan, type PlanInput } from '@/ai';
import { at } from '@/lib/dates';
import type { PlanOverview } from '@/services/types';
import type { DayEdit } from '@/store/plan';
import type { Activity, HealthDay, PlanDay, SportId, User } from '@/types/models';

const HISTORY_DAYS = 28;
/** One recovery inside each band, to show what the plan does in all of them. */
const BAND_SAMPLES = { good: 80, warn: 50, bad: 25 } as const;

export interface GoalRace {
  date: string;
  sport: SportId;
  name?: string;
  eventId?: string;
}
/** Everything the plan depends on. The demo reads it from the phone, a real account from the server. */
export interface PlanSource {
  me: User;
  /** Only mine. */
  activities: Activity[];
  race?: GoalRace;
  health?: HealthDay;
  /** By local day (yyyy-MM-dd). */
  days: Record<string, DayEdit>;
  /** Days before it were never planned, so they are not missed. */
  since: string | null;
  isPro: boolean;
  /** The moment to plan from. Now, when it is not given: the server gives the time in Brazil. */
  now?: Date;
  /** Fixes the weekday the plan starts on. */
  anchor?: Date;
}

export const dayKey = (date: Date | string) => format(new Date(date), 'yyyy-MM-dd');
export const startOfToday = () => at(new Date(), 0);
export const startOfThisWeek = () => startOfWeek(new Date(), { weekStartsOn: 1 });

export function planInput({
  me,
  activities,
  race,
  health,
  isPro,
  anchor,
  ...source
}: PlanSource): PlanInput {
  const now = source.now ?? new Date();
  const minutes = activities
    .filter((a) => {
      const ago = differenceInCalendarDays(now, new Date(a.startedAt));
      return ago >= 0 && ago < HISTORY_DAYS;
    })
    .reduce((sum, a) => sum + a.durationSec / 60, 0);
  return {
    sports: me.sports,
    level: me.level,
    times: me.times,
    goal: me.goal?.kind,
    race: race && { date: new Date(race.date), sport: race.sport },
    recovery: health?.recovery,
    recentMinutes: minutes > 0 ? minutes / (HISTORY_DAYS / 7) : undefined,
    isAdaptive: isPro,
    anchor,
  };
}

/** The generated plan with what was done, fixed or changed on top. */
export function planDays(source: PlanSource, from: Date, count: number): PlanDay[] {
  const { activities, days, since, isPro, now = new Date() } = source;
  const trained = new Map<string, Activity>();
  activities.forEach((a) => {
    const key = dayKey(a.startedAt);
    const other = trained.get(key);
    if (!other || a.durationSec > other.durationSec) trained.set(key, a);
  });

  return generatePlan(planInput(source), now, from, count).map((day): PlanDay => {
    const key = dayKey(day.date);
    const edit: DayEdit = days[key] ?? {};
    const activity = trained.get(key);
    const ahead = differenceInCalendarDays(day.date, now);
    const isBefore = since !== null && key < dayKey(since);
    // Without Pro the changes of the coach wait; what the person fixed stays.
    const isFixed = edit.workout !== undefined && (isPro || edit.isDone || edit.locked);
    const workout = isBefore ? null : isFixed ? (edit.workout ?? null) : day.workout;
    const isDone = Boolean(activity) || Boolean(edit.isDone);
    return {
      date: day.date.toISOString(),
      status: isDone ? 'done' : !workout ? 'rest' : ahead < 0 ? 'missed' : 'planned',
      workout,
      locked: Boolean(edit.locked),
      phase: day.phase,
      isLight: day.isLight,
      adjustment: isFixed || isDone ? undefined : day.adjustment,
      isChanged: isPro && Boolean(edit.isChanged),
      trained: activity && {
        activityId: activity.id,
        sport: activity.sport,
        title: activity.title,
        minutes: Math.round(activity.durationSec / 60),
      },
    };
  });
}

export function planOverview(source: PlanSource): PlanOverview {
  const { race, health } = source;
  const [today] = planDays(source, startOfToday(), 1);
  const planned = today.adjustment?.before ?? today.workout;
  const daysLeft = race ? differenceInCalendarDays(new Date(race.date), new Date()) : -1;
  return {
    today,
    race: race && daysLeft >= 0 ? { ...race, daysLeft } : undefined,
    advice: adviceFor(today.workout, health),
    bands: planned && {
      good: adjustForRecovery(planned, BAND_SAMPLES.good).workout,
      warn: adjustForRecovery(planned, BAND_SAMPLES.warn).workout,
      bad: adjustForRecovery(planned, BAND_SAMPLES.bad).workout,
    },
  };
}

/** A done or locked session is kept as it is, whatever the plan becomes. */
export function editDay(
  source: PlanSource,
  date: string,
  change: { isDone?: boolean; locked?: boolean },
): DayEdit {
  const [day] = planDays(source, at(new Date(date), 0), 1);
  const edit: DayEdit = { ...source.days[dayKey(date)], ...change };
  if (edit.isDone || edit.locked) edit.workout = day.workout;
  else if (!edit.isChanged) delete edit.workout;
  return edit;
}
