import { subDays } from 'date-fns';

import { advancedInsights, summarize, type Peers } from '@/lib/insights';
import type { InsightsService } from '@/services/types';
import type { Activity, User } from '@/types/models';

import { ServiceError } from '../errors';
import { myActivities } from './activity';
import { load } from './client';
import { feed } from './feed';
import { healthHistory } from './health';
import { loadMe } from './user';
import { z } from './views';

const YEAR = 365;

const Alike = z
  .object({
    count: z.number(),
    isLocal: z.boolean(),
    position: z.number(),
    workouts: z.number(),
    hours: z.number(),
    km: z.number(),
    tenK: z.number().nullable(),
  })
  .nullable();
const WEEKS_A_YEAR = 52;

/** The server only tells averages of a big enough group. What is mine comes from my workouts. */
async function peersOf(me: User): Promise<Peers | null> {
  const alike = await load(Alike, 'peers');
  if (!alike) return null;
  const { count, isLocal, tenK } = alike;
  const mine = me.records.find((r) => r.sport === 'run' && r.label === '10 km')?.value;
  return {
    count,
    isLocal,
    position: null,
    rows: [
      ...(['workouts', 'hours', 'km'] as const).map((metric) => ({
        metric,
        mine: me.stats[metric] / WEEKS_A_YEAR,
        theirs: alike[metric] / WEEKS_A_YEAR,
      })),
      ...(mine !== undefined && tenK !== null
        ? [{ metric: 'tenK' as const, mine, theirs: tenK }]
        : []),
    ],
  };
}

/** Everything is known, so the totals come from the workouts and nothing is estimated. */
const withTotals = (me: User, activities: Activity[]): User => ({
  ...me,
  stats: {
    ...me.stats,
    workouts: activities.length,
    km: activities.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0),
    steps: activities.reduce((sum, a) => sum + (a.steps ?? 0), 0),
    hours: activities.reduce((sum, a) => sum + a.durationSec / 3600, 0),
  },
});

export const insights: InsightsService = {
  summary: async (period) => {
    const now = new Date();
    const [me, activities, posts, followers] = await Promise.all([
      loadMe(),
      myActivities(subDays(now, YEAR)),
      feed.byAuthor('me'),
      load(z.array(z.string()), 'my_followers'),
    ]);
    return summarize({ period, now, me: withTotals(me, activities), activities, posts, followers });
  },
  advanced: async () => {
    const now = new Date();
    if (!(await load(z.boolean(), 'is_pro'))) throw new ServiceError('not_allowed');
    const [me, activities, health] = await Promise.all([
      loadMe(),
      myActivities(subDays(now, YEAR)),
      healthHistory(84),
    ]);
    const mine = withTotals(me, activities);
    return {
      ...advancedInsights({ now, me: mine, others: [], activities, health }),
      peers: await peersOf(mine),
    };
  },
};
