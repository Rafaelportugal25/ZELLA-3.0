import { subDays } from 'date-fns';

import { at } from '@/lib/dates';
import {
  dayKey,
  editDay,
  planDays,
  planOverview,
  startOfThisWeek,
  startOfToday,
  type GoalRace,
  type PlanSource,
} from '@/lib/plan-days';
import type { PlanService } from '@/services/types';
import type { DayEdit } from '@/store/plan';
import { PlannedWorkout, type User } from '@/types/models';

import { myActivities } from './activity';
import { ask, load, myId, supabase } from './client';
import { event } from './event';
import { healthHistory } from './health';
import { loadMe } from './user';
import { z } from './views';

/** The plan looks four weeks back; the calendar goes a little further. */
const PAST_DAYS = 62;

async function goalRace(me: User): Promise<GoalRace | undefined> {
  if (me.goal?.kind !== 'race') return undefined;
  const { eventId, date } = me.goal;
  // An event that is gone leaves only the date.
  const race = eventId ? await event.byId(eventId).catch(() => null) : null;
  const when = race?.startsAt ?? date;
  return when
    ? { date: when, name: race?.name, eventId: race?.id, sport: race?.sport ?? me.sports[0] }
    : undefined;
}

async function savedDays(from: Date): Promise<Record<string, DayEdit>> {
  const rows = await ask(
    supabase()
      .from('plan_days')
      .select('day, is_done, locked, has_workout, workout, is_changed')
      .eq('user_id', await myId())
      .gte('day', dayKey(from)),
  );
  return Object.fromEntries(
    rows.map((row) => {
      const workout = PlannedWorkout.nullable().safeParse(row.workout);
      return [
        row.day,
        {
          isDone: row.is_done,
          locked: row.locked,
          isChanged: row.is_changed,
          ...(row.has_workout && workout.success ? { workout: workout.data } : null),
        },
      ];
    }),
  );
}

export async function planSource(from = startOfToday()): Promise<PlanSource> {
  const past = subDays(from < startOfToday() ? from : startOfToday(), PAST_DAYS);
  const [me, activities, days, isPro, [health], session] = await Promise.all([
    loadMe(),
    myActivities(past),
    savedDays(past),
    load(z.boolean(), 'is_pro'),
    healthHistory(1),
    supabase().auth.getSession(),
  ]);
  return {
    me,
    activities,
    race: await goalRace(me),
    health,
    days,
    since: session.data.session?.user.created_at ?? null,
    isPro,
  };
}

export const saveDay = async (day: string, edit: DayEdit) => {
  await ask(
    supabase()
      .from('plan_days')
      .upsert({
        user_id: await myId(),
        day,
        is_done: Boolean(edit.isDone),
        locked: Boolean(edit.locked),
        is_changed: Boolean(edit.isChanged),
        has_workout: edit.workout !== undefined,
        workout: edit.workout ?? null,
      })
      .select('day'),
  );
};

const read = async (from: Date, count: number) => planDays(await planSource(from), from, count);

export const plan: PlanService = {
  week: () => read(startOfThisWeek(), 7),
  days: (from, count) => read(at(new Date(from), 0), count),
  overview: async () => planOverview(await planSource()),
  updateDay: async (date, change) => {
    const from = at(new Date(date), 0);
    await saveDay(dayKey(date), editDay(await planSource(from), date, change));
  },
};
