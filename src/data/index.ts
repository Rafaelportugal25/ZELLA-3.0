import { isSameDay } from 'date-fns';

import { buildActivities } from './activities';
import { buildChallenges, buildCommunities } from './communities';
import { buildEvents } from './events';
import { buildHealth } from './health';
import { buildInbox, buildNotifications } from './inbox';
import { buildNews } from './news';
import { buildComments, buildPosts, buildStories } from './posts';
import { buildUsers, buildXpHistory } from './users';

/** The whole demo world. Same `now`, same data. Dates are relative to `now`. */
export function buildSeed(now: Date) {
  const activities = buildActivities(now);
  const events = buildEvents(now);
  const news = buildNews(now);
  const posts = buildPosts(now, activities, events, news);
  const communities = buildCommunities();
  return {
    now,
    users: buildUsers(now),
    activities,
    posts,
    comments: buildComments(now, posts),
    stories: buildStories(now),
    events,
    communities,
    challenges: buildChallenges(now, communities),
    news,
    health: buildHealth(now, 87),
    ...buildInbox(now),
    notifications: buildNotifications(now),
    xpHistory: buildXpHistory(now),
    /** Requests waiting for Gabriel. */
    pendingRequestIds: ['u_lucas'],
    connectedDevices: ['whoop' as const],
  };
}

export type Seed = ReturnType<typeof buildSeed>;

let cached: Seed | null = null;

/** Built once per day, on first use. */
export function getSeed(now = new Date()): Seed {
  if (!cached || !isSameDay(cached.now, now)) cached = buildSeed(now);
  return cached;
}
