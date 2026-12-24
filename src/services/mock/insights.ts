import { buildFollowers } from '@/data/followers';
import { advancedInsights, summarize } from '@/lib/insights';
import type { InsightsService } from '@/services/types';
import type { HealthDay } from '@/types/models';

import { read } from './network';
import { requirePro } from './pro';
import { world } from './world';

export function createInsights(health: (days: number) => HealthDay[]): InsightsService {
  return {
    summary: (period) =>
      read(() => {
        const { me, activities, posts, viewPost, isDemo } = world();
        const now = new Date();
        return summarize({
          period,
          now,
          me,
          activities: activities.filter((a) => a.userId === me.id),
          posts: posts.filter((p) => p.authorId === me.id).map(viewPost),
          followers: isDemo ? buildFollowers(now) : [],
        });
      }),
    advanced: () =>
      read(() => {
        requirePro('advanced_insights');
        const { me, others, activities } = world();
        return advancedInsights({
          now: new Date(),
          me,
          others,
          activities: activities.filter((a) => a.userId === me.id),
          health: health(84),
        });
      }),
  };
}
