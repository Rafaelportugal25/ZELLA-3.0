import {
  addDays,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from 'date-fns';

import type { Activity, HealthDay, SportId, User } from '@/types/models';

import { formatDay, monthName, shortWeekday } from './dates';
import { createRandom } from './random';

export type Period = 'week' | 'month' | 'year';
export const PERIODS: Period[] = ['week', 'month', 'year'];

/** A month is four whole weeks, so both sides of a comparison have the same weekdays. */
const DAYS: Record<Period, number> = { week: 7, month: 28, year: 365 };
/** Workout by workout, the app keeps this much; older months only have totals. */
export const DETAIL_DAYS = 90;
const MONTHS = 12;
const HEAT_WEEKS = 12;
const WEEK_DAYS = 7;

export interface Totals {
  hours: number;
  steps: number;
  workouts: number;
}
export interface TotalBar {
  label: string;
  description: string;
  value: number;
}
export interface SportShare {
  sport: SportId;
  hours: number;
}
export interface Insights {
  period: Period;
  totals: Totals;
  /** The same time before. Null for the year: there is nothing older. */
  previous: Totals | null;
  /** Hours by day, week or month. */
  bars: TotalBar[];
  sports: SportShare[];
  /** Hour of the day with most workouts, and which part of them it has. */
  best: { hour: number; share: number } | null;
  /** Whole weeks, Monday first.. */
  heat: { date: string; minutes: number }[];
  /** Running, one point per workout, oldest first. */
  pace: { date: string; secPerKm: number }[];
  engagement: { kudos: number; comments: number; followers: number };
  hasWorkouts: boolean;
}

const totalsOf = (activities: Activity[]): Totals => ({
  hours: activities.reduce((sum, a) => sum + a.durationSec / 3600, 0),
  steps: activities.reduce((sum, a) => sum + (a.steps ?? 0), 0),
  workouts: activities.length,
});

const agoOf = (now: Date, date: string) => differenceInCalendarDays(now, new Date(date));
/** Between `from` (included) and `to` days ago. */
const between = (activities: Activity[], now: Date, from: number, to: number) =>
  activities.filter((a) => {
    const ago = agoOf(now, a.startedAt);
    return ago >= from && ago < to;
  });

export function sportHours(activities: Activity[]): SportShare[] {
  const hours = new Map<SportId, number>();
  for (const a of activities) hours.set(a.sport, (hours.get(a.sport) ?? 0) + a.durationSec / 3600);
  return [...hours]
    .map(([sport, value]) => ({ sport, hours: value }))
    .sort((a, b) => b.hours - a.hours);
}

/**
 * Hours of the last 12 months, oldest first. The recent ones come from the workouts; the rest of
 * the yearly total is spread over the others, so the bars always add up to it.
 */
export function yearHours(me: Pick<User, 'id' | 'stats'>, activities: Activity[], now: Date) {
  const hours = Array.from({ length: MONTHS }, () => 0);
  for (const a of activities) {
    const month = differenceInCalendarMonths(now, new Date(a.startedAt));
    if (month >= 0 && month < MONTHS) hours[MONTHS - 1 - month] += a.durationSec / 3600;
  }
  const known = hours.reduce((sum, value) => sum + value, 0);
  const oldest = differenceInCalendarMonths(now, subDays(now, DETAIL_DAYS));
  const rest = Math.max(0, me.stats.hours - known);
  const random = createRandom(`year:${me.id}`);
  const weights = Array.from({ length: MONTHS - 1 - oldest }, () => random.between(0.7, 1.3));
  const total = weights.reduce((sum, w) => sum + w, 0);
  weights.forEach((weight, i) => (hours[i] += (rest * weight) / total));
  return hours;
}

function barsFor(period: Period, me: User, activities: Activity[], now: Date): TotalBar[] {
  const hoursOf = (from: number, to: number) => totalsOf(between(activities, now, from, to)).hours;
  if (period === 'week') {
    return Array.from({ length: WEEK_DAYS }, (_, i) => {
      const ago = WEEK_DAYS - 1 - i;
      const day = subDays(now, ago);
      return {
        label: shortWeekday(day)[0].toUpperCase(),
        description: formatDay(day),
        value: hoursOf(ago, ago + 1),
      };
    });
  }
  if (period === 'month') {
    return [3, 2, 1, 0].map((week) => {
      const from = week * WEEK_DAYS;
      const [first, last] = [subDays(now, from + WEEK_DAYS - 1), subDays(now, from)];
      const short = (date: Date) => `${date.getDate()}/${date.getMonth() + 1}`;
      return {
        label: short(first),
        description: `${short(first)} a ${short(last)}`,
        value: hoursOf(from, from + WEEK_DAYS),
      };
    });
  }
  return yearHours(me, activities, now).map((value, i) => {
    const name = monthName(subMonths(startOfMonth(now), MONTHS - 1 - i));
    return { label: name[0].toUpperCase(), description: name, value };
  });
}

export function bestHour(activities: Activity[]): Insights['best'] {
  if (activities.length === 0) return null;
  const count = new Map<number, number>();
  for (const { startedAt } of activities) {
    const hour = new Date(startedAt).getHours();
    count.set(hour, (count.get(hour) ?? 0) + 1);
  }
  const [hour, times] = [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return { hour, share: times / activities.length };
}

function heatOf(activities: Activity[], now: Date): Insights['heat'] {
  const first = subDays(startOfWeek(now, { weekStartsOn: 1 }), (HEAT_WEEKS - 1) * WEEK_DAYS);
  const days = differenceInCalendarDays(now, first) + 1;
  const minutes = Array.from({ length: days }, () => 0);
  for (const a of activities) {
    const day = differenceInCalendarDays(new Date(a.startedAt), first);
    if (day >= 0 && day < days) minutes[day] += a.durationSec / 60;
  }
  return minutes.map((value, i) => ({ date: addDays(first, i).toISOString(), minutes: value }));
}

interface SummaryInput {
  period: Period;
  now: Date;
  me: User;
  activities: Activity[];
  posts: { createdAt: string; kudosCount: number; commentCount: number }[];
  /** When each new follower arrived. */
  followers: string[];
}

export function summarize({
  period,
  now,
  me,
  activities,
  posts,
  followers,
}: SummaryInput): Insights {
  const days = DAYS[period];
  const recent = between(activities, now, 0, days);
  const isRecent = (date: string) => {
    const ago = agoOf(now, date);
    return ago >= 0 && ago < days;
  };
  const shown = posts.filter((p) => isRecent(p.createdAt));
  const { hours, steps, workouts } = me.stats;
  return {
    period,
    totals: period === 'year' ? { hours, steps, workouts } : totalsOf(recent),
    previous: period === 'year' ? null : totalsOf(between(activities, now, days, days * 2)),
    bars: barsFor(period, me, activities, now),
    sports: sportHours(recent),
    best: bestHour(recent),
    heat: heatOf(activities, now),
    // One week has too few runs to draw a line.
    pace: between(activities, now, 0, period === 'year' ? DETAIL_DAYS : DAYS.month)
      .filter((a) => a.sport === 'run' && a.distanceKm)
      .map((a) => ({ date: a.startedAt, secPerKm: a.durationSec / a.distanceKm! }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    engagement: {
      kudos: shown.reduce((sum, p) => sum + p.kudosCount, 0),
      comments: shown.reduce((sum, p) => sum + p.commentCount, 0),
      followers: followers.filter(isRecent).length,
    },
    hasWorkouts: activities.length > 0 || workouts > 0,
  };
}

/* ---------- Pro ---------- */

export type PeerMetric = 'workouts' | 'hours' | 'km' | 'tenK';
export interface AdvancedInsights {
  /** Hours of each of the last 12 weeks, oldest first. */
  load: number[];
  /** Oldest first. Empty without a device. */
  /** False with no device: there is nothing to draw, and something to connect. */
  hasWatch: boolean;
  recovery: number[];
  sleep: number[];
  /** Hours in the last four weeks against the four before. */
  sports: { sport: SportId; hours: number; previous: number }[];
  peers: Peers | null;
}
export interface Peers {
  count: number;
  /** False when the city had too few people like this one, so the whole app is compared. */
  isLocal: boolean;
  /** Place by hours trained, among the others and this person. */
  /** Null where the place would give others away. */
  position: number | null;
  rows: { metric: PeerMetric; mine: number; theirs: number }[];
}

const MIN_PEERS = 3;
const WEEKS_A_YEAR = 52;
const tenKm = (user: User) =>
  user.records.find((r) => r.sport === 'run' && r.label === '10 km')?.value;
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Same level, same main sport and, when there are enough, same city. */
export function comparePeers(me: User, others: User[]): Peers | null {
  const alike = others.filter((u) => u.level === me.level && u.sports.includes(me.sports[0]));
  const near = alike.filter((u) => u.city === me.city);
  const isLocal = near.length >= MIN_PEERS;
  const peers = isLocal ? near : alike;
  if (peers.length < MIN_PEERS) return null;
  const perWeek = (metric: 'workouts' | 'hours' | 'km') => ({
    metric,
    mine: me.stats[metric] / WEEKS_A_YEAR,
    theirs: mean(peers.map((u) => u.stats[metric])) / WEEKS_A_YEAR,
  });
  const rows: Peers['rows'] = [perWeek('workouts'), perWeek('hours'), perWeek('km')];
  const mine = tenKm(me);
  const theirs = peers.map(tenKm).filter((value) => value !== undefined);
  if (mine !== undefined && theirs.length > 0) {
    rows.push({ metric: 'tenK', mine, theirs: mean(theirs) });
  }
  return {
    count: peers.length,
    isLocal,
    position: 1 + peers.filter((u) => u.stats.hours > me.stats.hours).length,
    rows,
  };
}

export function advancedInsights({
  now,
  me,
  others,
  activities,
  health,
}: {
  now: Date;
  me: User;
  others: User[];
  activities: Activity[];
  health: HealthDay[];
}): AdvancedInsights {
  const today = startOfDay(now);
  const hoursOf = (from: number, to: number) =>
    totalsOf(between(activities, today, from, to)).hours;
  const [recent, before] = [
    sportHours(between(activities, today, 0, DAYS.month)),
    sportHours(between(activities, today, DAYS.month, DAYS.month * 2)),
  ];
  const all = [...new Set([...recent, ...before].map(({ sport }) => sport))];
  const inWeeks = (metric: 'recovery' | 'sleepHours') =>
    Array.from({ length: Math.ceil(health.length / WEEK_DAYS) }, (_, i) =>
      health.slice(i * WEEK_DAYS, (i + 1) * WEEK_DAYS).flatMap((day) => day[metric] ?? []),
    )
      .filter((week) => week.length > 0)
      .map(mean);
  const find = (list: SportShare[], sport: SportId) =>
    list.find((s) => s.sport === sport)?.hours ?? 0;
  return {
    load: Array.from({ length: HEAT_WEEKS }, (_, i) => {
      const from = (HEAT_WEEKS - 1 - i) * WEEK_DAYS;
      return hoursOf(from, from + WEEK_DAYS);
    }),
    hasWatch: health.length > 0,
    recovery: inWeeks('recovery'),
    sleep: inWeeks('sleepHours'),
    sports: all.map((sport) => ({
      sport,
      hours: find(recent, sport),
      previous: find(before, sport),
    })),
    peers: comparePeers(me, others),
  };
}
