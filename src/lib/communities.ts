import { differenceInCalendarDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

import type { ChallengeView, CommunityView } from '@/services';
import type { Challenge, Community, SportId, User } from '@/types/models';

import { copy } from './copy';
import { formatNumber } from './format';

const t = copy.challenge;

/** Picture of the top of a community: its own choice or one that comes from its id. */
export const coverOf = ({
  id,
  city,
  sports,
  cover,
}: Pick<Community, 'id' | 'city' | 'sports' | 'cover'>) => ({
  id: cover?.seed ?? id,
  sport: cover?.sport ?? sports[0],
  city,
});

const decimals = (value: number) => (Number.isInteger(Math.round(value * 10) / 10) ? 0 : 1);

/** Number without the unit: "78", "6,5" */
export const amountNumber = (value: number) => formatNumber(value, decimals(value));

/** "78 km", "6,5 h", "8 treinos" */
export const amountText = (value: number, unit: Challenge['unit']) =>
  `${amountNumber(value)} ${unitText(value, unit)}`;

/** Rounded down: 100% only when the goal is reached. */
export const percentText = (value: number, goal: number) => `${Math.floor((value * 100) / goal)}%`;

export const unitText = (value: number, unit: Challenge['unit']) =>
  unit === 'workouts' ? (value === 1 ? t.workout : t.workouts) : unit;

/** "31 de dez" */
const dayText = (date: Date) => format(date, "d 'de' MMM", { locale: ptBR }).replace('.', '');

export const endText = ({ endsAt }: Pick<Challenge, 'endsAt'>) => dayText(new Date(endsAt));

/** "1 a 31 de dez", "20 de dez a 17 de jan" */
export function periodText({ startsAt, endsAt }: Pick<Challenge, 'startsAt' | 'endsAt'>): string {
  const [start, end] = [new Date(startsAt), new Date(endsAt)];
  const sameMonth =
    start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  return t.period(sameMonth ? String(start.getDate()) : dayText(start), dayText(end));
}

export const daysLeft = ({ endsAt }: Pick<Challenge, 'endsAt'>, now = new Date()) =>
  differenceInCalendarDays(new Date(endsAt), now);

/** "Termina hoje", "Falta 1 dia", "Faltam 9 dias", "Encerrado" */
export function deadlineText(challenge: Pick<Challenge, 'endsAt'>, now = new Date()): string {
  const days = daysLeft(challenge, now);
  if (new Date(challenge.endsAt) < now) return t.over;
  return days === 0 ? t.endsToday : t.daysLeft(days);
}

/** What is still missing, and how much that is per day. */
export function paceText(challenge: ChallengeView, now = new Date()): string {
  const { goal, myProgress, unit, isDone, isOver } = challenge;
  if (isDone) return t.done;
  if (isOver) return t.missed;
  // Rounded up, so doing exactly what the text says is enough.
  const missing = Math.ceil((goal - myProgress) * 10) / 10;
  const days = daysLeft(challenge, now) + 1;
  const left = t.missing(amountText(missing, unit), missing);
  if (days === 1 || unit === 'workouts') return left;
  return `${left} ${t.perDay(amountText(Math.ceil((missing / days) * 10) / 10, unit))}`;
}

/** Running ones first, those of the person before the others. */
export const sortChallenges = (challenges: ChallengeView[]) =>
  [...challenges].sort(
    (a, b) => Number(a.isOver) - Number(b.isOver) || Number(b.joined) - Number(a.joined),
  );

/** Communities to discover: more sports in common first. Joining one does not move it. */
export const sortByFit = (communities: CommunityView[], me: User) => {
  const fit = (c: Community) => c.sports.filter((sport) => me.sports.includes(sport)).length;
  return [...communities].sort((a, b) => fit(b) - fit(a) || b.memberCount - a.memberCount);
};

/** Sports present in a list, those of the person first. */
export const sportsIn = (communities: Community[], me: User): SportId[] =>
  [...new Set(communities.flatMap((c) => c.sports))].sort(
    (a, b) => Number(me.sports.includes(b)) - Number(me.sports.includes(a)),
  );
