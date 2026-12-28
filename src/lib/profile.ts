import type {
  Activity,
  Community,
  Medal,
  PersonalRecord,
  ProfileSection,
  User,
  Visibility,
} from '@/types/models';

import { copy } from './copy';
import { formatDuration, formatHours, formatNumber, formatSteps } from './format';
import { streakDays } from './scoring';

export const PROFILE_SECTIONS: ProfileSection[] = [
  'activity',
  'resume',
  'records',
  'medals',
  'recommendations',
  'health',
];
export const MAX_PINNED = 3;

/** Health belongs to the person until they say otherwise (APP.md, 8.13). */
export const visibilityOf = (user: Pick<User, 'visibility'>, section: ProfileSection): Visibility =>
  user.visibility?.[section] ?? (section === 'health' ? 'private' : 'public');

interface Viewer {
  isMe: boolean;
  connection: string;
}
export function canSee(user: Pick<User, 'visibility'> & Viewer, section: ProfileSection): boolean {
  if (user.isMe) return true;
  const visibility = visibilityOf(user, section);
  return (
    visibility === 'public' || (visibility === 'connections' && user.connection === 'connected')
  );
}

export const recordValue = ({ kind, value }: Pick<PersonalRecord, 'kind' | 'value'>) =>
  kind === 'time' ? formatDuration(value) : `${formatNumber(value)} kg`;

/** The record to show off: the main sport first, then the most recent. */
export function bestRecord({ records, sports }: Pick<User, 'records' | 'sports'>) {
  const rank = (record: PersonalRecord) => {
    const index = sports.indexOf(record.sport);
    return index < 0 ? sports.length : index;
  };
  return [...records].sort((a, b) => rank(a) - rank(b) || b.date.localeCompare(a.date))[0];
}

/** Medals from the seed plus the ones deserved by what the person did in the app. */
export function earnedMedals(me: User, activities: Activity[], communities: Community[]): string[] {
  const mine = activities.filter((a) => a.userId === me.id);
  const longest = mine
    .filter((a) => a.sport === 'run')
    .reduce((max, a) => Math.max(max, a.distanceKm ?? 0), 0);
  const streak = streakDays(mine, new Date());
  const early = mine.filter((a) => new Date(a.startedAt).getHours() < 7).length;
  const groups = communities.filter((c) => c.memberIds.includes(me.id));
  const deserved: [Medal['id'], boolean][] = [
    ['m_first', mine.length > 0],
    ['m_streak7', streak >= 7],
    ['m_streak30', streak >= 30],
    ['m_10k', longest >= 10],
    ['m_21k', longest >= 21],
    ['m_42k', longest >= 42],
    ['m_early', early >= 10],
    ['m_team', groups.length >= 3],
    ['m_founder', groups.some((c) => c.founderId === me.id)],
    ['m_100h', me.stats.hours >= 100],
  ];
  return [...new Set([...me.medalIds, ...deserved.filter(([, isDue]) => isDue).map(([id]) => id)])];
}

/** Months from the newest to the oldest, each with its entries in the order they came. */
export function byMonth<T extends { createdAt: string }>(entries: T[]) {
  const months = new Map<string, T[]>();
  for (const entry of entries) {
    const date = new Date(entry.createdAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    months.set(key, [...(months.get(key) ?? []), entry]);
  }
  return [...months.entries()].map(([key, items]) => ({
    key,
    date: new Date(items[0].createdAt),
    items,
  }));
}

export type StatId = keyof typeof copy.profile.stats;
export const statText = (id: StatId, value: number) =>
  id === 'steps' ? formatSteps(value) : id === 'hours' ? formatHours(value) : formatNumber(value);
/** "1 treino", "0,5 hora", "2 treinos". */
export const statLabel = (id: StatId, value: number) =>
  copy.profile[value > 0 && value < 2 ? 'statsOne' : 'stats'][id];
