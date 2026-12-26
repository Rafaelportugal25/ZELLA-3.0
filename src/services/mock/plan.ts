import { addDays } from 'date-fns';

import { coachReply } from '@/ai';
import { at } from '@/lib/dates';
import {
  dayKey as keyOf,
  editDay,
  planDays as daysOf,
  planInput,
  planOverview,
  startOfThisWeek,
  startOfToday,
  type GoalRace,
  type PlanSource,
} from '@/lib/plan-days';
import type { CoachMessageView, CoachService, PlanService } from '@/services/types';
import { usePlanStore, type CoachMessage, type DayEdit } from '@/store/plan';
import { useSession } from '@/store/session';
import type { HealthDay } from '@/types/models';

import { requirePro } from './pro';
import { found, network, read, ServiceError, wait, write } from './network';
import { world } from './world';

const COACH_DAYS = 14;
const COACH_HISTORY = 60;

export function createPlanServices(healthToday: () => HealthDay | undefined): {
  plan: PlanService;
  coach: CoachService;
} {
  /** The race the plan leads to, from an event or from a date. */
  const goalRace = (): GoalRace | undefined => {
    const { me, events } = world();
    if (me.goal?.kind !== 'race') return undefined;
    const event = events.find(({ id }) => id === me.goal?.eventId);
    const date = event?.startsAt ?? me.goal.date;
    return date
      ? { date, name: event?.name, eventId: event?.id, sport: event?.sport ?? me.sports[0] }
      : undefined;
  };

  const source = (): PlanSource => {
    const { me, activities, isDemo } = world();
    const { days, since, isPro } = usePlanStore.getState();
    return {
      me,
      activities: activities.filter((a) => a.userId === me.id),
      race: goalRace(),
      health: healthToday(),
      days,
      since,
      isPro,
      // The demo opens on a strong day, whatever the weekday (APP.md, 7.2).
      anchor: isDemo ? new Date() : undefined,
    };
  };
  const planDays = (from: Date, count: number) => daysOf(source(), from, count);

  const plan: PlanService = {
    week: () => read(() => planDays(startOfThisWeek(), 7)),
    days: (from, count) => read(() => planDays(at(new Date(from), 0), count)),
    overview: () => read(() => planOverview(source())),
    updateDay: (date, change) =>
      write(() => {
        const edit = editDay(source(), date, change);
        usePlanStore.setState((s) => ({ days: { ...s.days, [keyOf(date)]: edit } }));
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
    // Nothing leaves the device here.
    hasConsent: async () => true,
    setConsent: async () => undefined,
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
        input: planInput(source()),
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
