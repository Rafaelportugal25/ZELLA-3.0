import { distanceBetween } from '@/data/places';
import { sportInText } from '@/data/sports';
import type { UserView } from '@/services';
import type { Level, SportId, TrainingTime, User } from '@/types/models';

import { copy } from './copy';
import { formatNumber } from './format';
import { plain } from './text';

const t = copy.people;

export type ReachBand = 'any' | 'neighborhood' | 'near' | 'city';

export interface PeopleFilters {
  sport: SportId | null;
  level: Level | 'any';
  reach: ReachBand;
  time: TrainingTime | 'any';
}
export const NO_PEOPLE_FILTERS: PeopleFilters = {
  sport: null,
  level: 'any',
  reach: 'any',
  time: 'any',
};

const NEAR_KM = 10;

/** Filters that live in the sheet, for the badge on its button. */
export const extraPeopleFilters = ({ level, reach, time }: PeopleFilters) =>
  [level, reach, time].filter((value) => value !== 'any').length;

type Place = Pick<User, 'city' | 'neighborhood'>;
const inReach: Record<ReachBand, (me: Place, user: Place) => boolean> = {
  any: () => true,
  neighborhood: (me, user) => distanceBetween(me, user) === 0,
  near: (me, user) => (distanceBetween(me, user) ?? Infinity) <= NEAR_KM,
  city: (me, user) => me.city === user.city,
};

export const filterPeople = <T extends User>(people: T[], me: User, filters: PeopleFilters): T[] =>
  people.filter(
    (user) =>
      (!filters.sport || user.sports.includes(filters.sport)) &&
      (filters.level === 'any' || user.level === filters.level) &&
      (filters.time === 'any' || user.times.includes(filters.time)) &&
      inReach[filters.reach](me, user),
  );

const listed = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} e ${items.at(-1)}`;

/** "Treina de manhã e no fim de semana · 6 km de você" */
export function routineText(me: Place, user: User): string {
  const km = distanceBetween(me, user);
  const where =
    km === null ? user.neighborhood : km === 0 ? t.sameNeighborhood : t.away(formatNumber(km));
  return `${t.trains(listed(user.times.map((time) => t.when[time])))} · ${where}`;
}

const tenKm = (user: User) =>
  user.records.find((record) => record.sport === 'run' && record.label === '10 km')?.value;

/** How close the pace must be for two people to run side by side. */
const PACE_GAP = 0.05;

/** The suggestion that fits best to train together, and why. Only in the same city. */
export function trainingPartner(
  me: User,
  people: UserView[],
): { user: UserView; reason: string } | null {
  const mine = tenKm(me);
  const ranked = people
    .filter((user) => user.city === me.city)
    .map((user) => {
      const theirs = tenKm(user);
      const samePace =
        mine !== undefined && theirs !== undefined && Math.abs(theirs - mine) / mine <= PACE_GAP;
      const sport = user.sports.find((s) => me.sports.includes(s));
      const sameTime = user.times.some((time) => me.times.includes(time));
      const why = samePace
        ? t.reasons.pace
        : sport
          ? t.reasons.sport(sportInText(sport))
          : undefined;
      const km = distanceBetween(me, user) ?? Infinity;
      return { user, why, sameTime, score: (samePace ? 4 : 0) + (sport ? 2 : 0) - km / 20 };
    })
    .filter(({ why, sameTime }) => why && sameTime)
    .sort((a, b) => b.score - a.score);
  const [best] = ranked;
  return best ? { user: best.user, reason: t.reasons.full(best.why!) } : null;
}

/** Search without accents or upper case. */
export const matches = (text: string, search: string) => plain(text).includes(plain(search));
