import { differenceInCalendarDays } from 'date-fns';

import type { Activity, Community, Tier } from '@/types/models';

export const POINTS_PER_HOUR = 1;
export const POINTS_PER_CHECKIN = 5;
/** Smaller groups are divided by this, so one person alone cannot lead the city. */
export const MIN_ACTIVE = 5;
export const XP = { workout: 40, checkin: 60, challenge: 200, community: 20, streak: 25 } as const;

const TIERS: { tier: Tier; from: number }[] = [
  { tier: 'bronze', from: 0 },
  { tier: 'silver', from: 1000 },
  { tier: 'gold', from: 3000 },
  { tier: 'elite', from: 7000 },
];

export interface TierProgress {
  tier: Tier;
  next: Tier | null;
  /** 0 to 1 on the way to the next tier. */
  progress: number;
  missing: number;
}

export function tierFor(xp: number): TierProgress {
  const index = TIERS.findLastIndex((t) => xp >= t.from);
  const current = TIERS[Math.max(index, 0)];
  const next = TIERS[Math.max(index, 0) + 1];
  if (!next) return { tier: current.tier, next: null, progress: 1, missing: 0 };
  return {
    tier: current.tier,
    next: next.tier,
    progress: (xp - current.from) / (next.from - current.from),
    missing: next.from - xp,
  };
}

/** Consecutive days with a workout, ending today or, if today is still open, yesterday. */
export function streakDays(activities: Pick<Activity, 'startedAt'>[], now: Date): number {
  const days = new Set(activities.map((a) => differenceInCalendarDays(now, new Date(a.startedAt))));
  let day = days.has(0) ? 0 : 1;
  let streak = 0;
  while (days.has(day)) {
    streak++;
    day++;
  }
  return streak;
}

const DAYS_OF_POINTS = 30;
/** Rankings only count the last 30 days. */
export const isRecent = (date: string, now = new Date()) =>
  differenceInCalendarDays(now, new Date(date)) < DAYS_OF_POINTS;

export function pointsFor(contribution: { hours: number; checkins: number }): number {
  return contribution.hours * POINTS_PER_HOUR + contribution.checkins * POINTS_PER_CHECKIN;
}

export interface RankedCommunity {
  community: Community;
  position: number;
  /** Positive means it climbed. */
  change: number;
  points: number;
  pointsPerMember: number;
}

/** Points per active member, so a small group can beat a big one. */
export function rankCommunities(
  communities: Community[],
  extraPoints: (communityId: string) => number = () => 0,
): RankedCommunity[] {
  return communities
    .map((community) => {
      const points = community.points + extraPoints(community.id);
      return {
        community,
        points,
        pointsPerMember: points / Math.max(community.activeMembers, MIN_ACTIVE),
      };
    })
    .sort(
      (a, b) =>
        b.pointsPerMember - a.pointsPerMember || a.community.name.localeCompare(b.community.name),
    )
    .map((row, index) => ({
      ...row,
      position: index + 1,
      change: row.community.previousPosition - (index + 1),
    }));
}
