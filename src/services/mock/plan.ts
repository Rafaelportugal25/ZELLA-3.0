import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns';

import { adjustForRecovery, adviceFor, coachReply, generatePlan, type PlanInput } from '@/ai';
import { at } from '@/lib/dates';
import type { CoachMessageView, CoachService, PlanOverview, PlanService } from '@/services/types';
import { usePlanStore, type CoachMessage, type DayEdit } from '@/store/plan';
import { useSession } from '@/store/session';
import type { Activity, HealthDay, PlanDay } from '@/types/models';

import { requirePro } from './pro';
import { found, network, read, ServiceError, wait, write } from './network';
import { world } from './world';

const HISTORY_DAYS = 28;
const COACH_DAYS = 14;
const COACH_HISTORY = 60;
/** One recovery inside each band, to show what the plan does in all of them. */
const BAND_SAMPLES = { good: 80, warn: 50, bad: 25 } as const;

const keyOf = (date: Date | string) => format(new Date(date), 'yyyy-MM-dd');
const startOfToday = () => at(new Date(), 0);

export function createPlanServices(healthToday: () => HealthDay | undefined): {
  plan: PlanService;
  coach: CoachService;
} {
  /** The race the plan leads to, from an event or from a date. */
  const goalRace = () => {
    const { me, events } = world();
    if (me.goal?.kind !== 'race') return undefined;
    const event = events.find(({ id }) => id === me.goal?.eventId);
    const date = event?.startsAt ?? me.goal.date;
    return date
      ? { date, name: event?.name, eventId: event?.id, sport: event?.sport ?? me.sports[0] }
      : undefined;
  };

  const planInput = (): PlanInput => {
    const { me, activities, isDemo } = world();
    const now = new Date();
    const race = goalRace();
    const recent = activities.filter((a) => {
      const ago = differenceInCalendarDays(now, new Date(a.startedAt));
      return a.userId === me.id && ago >= 0 && ago < HISTORY_DAYS;
    });
    const minutes = recent.reduce((sum, a) => sum + a.durationSec / 60, 0);
    return {
      sports: me.sports,
      level: me.level,
      times: me.times,
      goal: me.goal?.kind,
      race: race && { date: new Date(race.date), sport: race.sport },
      recovery: healthToday()?.recovery,
      recentMinutes: minutes > 0 ? minutes / (HISTORY_DAYS / 7) : undefined,
      isAdaptive: usePlanStore.getState().isPro,
      // The demo opens on a strong day, whatever the weekday (APP.md, 7.2).
      anchor: isDemo ? now : undefined,
    };
  };

  function planDays(from: Date, count: number): PlanDay[] {
    const now = new Date();
    const { me, activities } = world();
    const { days, since, isPro } = usePlanStore.getState();
    const trained = new Map<string, Activity>();
    activities
      .filter((a) => a.userId === me.id)
      .forEach((a) => {
        const key = keyOf(a.startedAt);
        const other = trained.get(key);
        if (!other || a.durationSec > other.durationSec) trained.set(key, a);
      });

    return generatePlan(planInput(), now, from, count).map((day): PlanDay => {
      const key = keyOf(day.date);
      const edit: DayEdit = days[key] ?? {};
      const activity = trained.get(key);
      const ahead = differenceInCalendarDays(day.date, now);
      const isBefore = since !== null && key < keyOf(since);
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

  const today = () => planDays(startOfToday(), 1)[0];

  const plan: PlanService = {
    week: () => read(() => planDays(startOfWeek(new Date(), { weekStartsOn: 1 }), 7)),
    days: (from, count) => read(() => planDays(at(new Date(from), 0), count)),
    overview: () =>
      read((): PlanOverview => {
        const now = new Date();
        const race = goalRace();
        const day = today();
        const health = healthToday();
        const planned = day.adjustment?.before ?? day.workout;
        const daysLeft = race ? differenceInCalendarDays(new Date(race.date), now) : -1;
        return {
          today: day,
          race: race && daysLeft >= 0 ? { ...race, daysLeft } : undefined,
          advice: adviceFor(day.workout, health),
          bands: planned && {
            good: adjustForRecovery(planned, BAND_SAMPLES.good).workout,
            warn: adjustForRecovery(planned, BAND_SAMPLES.warn).workout,
            bad: adjustForRecovery(planned, BAND_SAMPLES.bad).workout,
          },
        };
      }),
    updateDay: (date, change) =>
      write(() => {
        const key = keyOf(date);
        const [day] = planDays(at(new Date(date), 0), 1);
        const { days } = usePlanStore.getState();
        const edit: DayEdit = { ...days[key], ...change };
        // A done or locked session is kept as it is, whatever the plan becomes.
        if (edit.isDone || edit.locked) edit.workout = day.workout;
        else if (!edit.isChanged) delete edit.workout;
        usePlanStore.setState({ days: { ...days, [key]: edit } });
      }),
  };

  const viewMessages = (): CoachMessageView[] => {
    const { coach, applied } = usePlanStore.getState();
    const lastProposal = coach.findLast((m) => m.change)?.id;
    const lastApplied = applied.at(-1)?.messageId;
    return coach.map((message) => {
      if (!message.change) return { ...message, status: undefined };
      if (message.state === 'applied') {
        return { ...message, status: message.id === lastApplied ? 'applied' : 'kept' };
      }
      const isOld = keyOf(message.change.days[0].date) < keyOf(new Date());
      if (isOld || message.id !== lastProposal) return { ...message, status: 'expired' };
      return { ...message, status: message.state === 'undone' ? 'undone' : 'pending' };
    });
  };

  const setState = (id: string, state: CoachMessage['state']) =>
    usePlanStore.setState((s) => ({
      coach: s.coach.map((m) => (m.id === id ? { ...m, state } : m)),
    }));

  let lastId = 0;
  const add = (message: Pick<CoachMessage, 'isMine' | 'text' | 'change' | 'state'>) => {
    const id = `coach_${Date.now().toString(36)}${(lastId++).toString(36)}`;
    const createdAt = new Date().toISOString();
    usePlanStore.setState((s) => ({
      coach: [...s.coach, { ...message, id, createdAt }].slice(-COACH_HISTORY),
    }));
    return id;
  };

  const coach: CoachService = {
    messages: () => read(viewMessages),
    send: async (text, onStep) => {
      const asked = await write(() => {
        requirePro('coach');
        return add({ isMine: true, text: text.trim() });
      });
      const race = goalRace();
      const reply = coachReply(text, {
        now: new Date(),
        days: planDays(addDays(startOfToday(), -1), COACH_DAYS + 1),
        input: planInput(),
        raceName: race?.name,
      });
      for (const step of reply.steps) {
        onStep(step);
        await wait(network.replyMs / 3);
      }
      // The demo may have been restored, or the account changed, while the coach was thinking.
      if (!usePlanStore.getState().coach.some((m) => m.id === asked)) return;
      add({
        isMine: false,
        text: reply.text,
        ...(reply.change ? { change: reply.change, state: 'pending' as const } : null),
      });
    },
    apply: (messageId) =>
      write(() => {
        requirePro('adaptive_plan');
        const message = found(viewMessages().find((m) => m.id === messageId));
        const { change, status } = message;
        if (!change || (status !== 'pending' && status !== 'undone')) {
          throw new ServiceError('not_allowed');
        }
        const { days, applied } = usePlanStore.getState();
        const next = { ...days };
        const before: Record<string, Pick<DayEdit, 'workout' | 'isChanged'>> = {};
        const isFree = (key: string) => !days[key]?.locked && !days[key]?.isDone;
        const remember = (key: string) => {
          before[key] = { workout: days[key]?.workout, isChanged: days[key]?.isChanged };
        };
        if (change.goal) {
          // A new race generates the plan again, so older changes ahead give way to it.
          Object.keys(days)
            .filter((key) => key >= keyOf(new Date()) && isFree(key))
            .forEach((key) => {
              remember(key);
              next[key] = { ...days[key], workout: undefined, isChanged: undefined };
            });
        } else {
          change.days.forEach(({ date, after }) => {
            const key = keyOf(date);
            if (!isFree(key)) return;
            remember(key);
            next[key] = { ...days[key], workout: after, isChanged: true };
          });
        }
        const goal = change.goal && { before: world().me.goal };
        if (change.goal) {
          useSession.setState((s) => ({ profile: { ...s.profile, goal: change.goal } }));
        }
        usePlanStore.setState({
          days: next,
          applied: [...applied, { messageId, days: before, goal }],
        });
        setState(messageId, 'applied');
      }),
    undo: (messageId) =>
      write(() => {
        const { days, applied } = usePlanStore.getState();
        const last = applied.at(-1);
        if (!last || last.messageId !== messageId) throw new ServiceError('not_allowed');
        const next = { ...days };
        Object.entries(last.days).forEach(([key, before]) => {
          // What was done or locked after the change stays.
          if (days[key]?.isDone || days[key]?.locked) return;
          // By name: a saved `undefined` is missing after a reload, and must still clear the change.
          next[key] = { ...days[key], workout: before.workout, isChanged: before.isChanged };
        });
        const { goal } = last;
        if (goal) {
          useSession.setState((s) => ({ profile: { ...s.profile, goal: goal.before } }));
        }
        usePlanStore.setState({ days: next, applied: applied.slice(0, -1) });
        setState(messageId, 'undone');
      }),
    clear: () =>
      write(() => {
        usePlanStore.setState({ coach: [], applied: [] });
      }),
  };

  return { plan, coach };
}
