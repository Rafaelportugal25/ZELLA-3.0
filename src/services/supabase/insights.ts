import { subDays } from 'date-fns';

import { advancedInsights, summarize } from '@/lib/insights';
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

/** Everything is known, so the totals come from the workouts and nothing is estimated. */
const withTotals = (me: User, activities: Activity[]): User => ({
  ...me,
  stats: {
    ...me.stats,
    workouts: activities.length,
    km: activities.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0),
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
    return advancedInsights({
      now,
      me: withTotals(me, activities),
      others: [],
      activities,
      health,
    });
  },
};
