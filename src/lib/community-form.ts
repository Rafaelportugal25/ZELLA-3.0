import { addDays, endOfDay, endOfMonth, startOfDay } from 'date-fns';

import type {
  Challenge,
  Community,
  CommunityInput,
  NewChallenge,
  SportId,
  User,
} from '@/types/models';

import { coverOf, daysLeft } from './communities';
import { copy } from './copy';
import { isFreeName } from './names';

const e = copy.communityForm.errors;
export const MAX_RULES = 8;
const COVERS = 4;
/** Sports with pictures far apart in colour, to complete the choice. */
const SCENES: SportId[] = ['run', 'hyrox', 'padel', 'yoga'];

type Cover = NonNullable<Community['cover']>;

export interface CommunityForm extends Pick<
  Community,
  'kind' | 'sports' | 'city' | 'neighborhood' | 'isPrivate'
> {
  name: string;
  description: string;
  /** One rule per line. */
  rules: string;
  /** Null until one is chosen: the first of the list counts. */
  cover: Cover | null;
}
export type CommunityErrors = Partial<Record<'name' | 'description' | 'sports', string>>;

export const emptyCommunity = (me: User): CommunityForm => ({
  name: '',
  description: '',
  kind: 'club',
  sports: me.sports.slice(0, 1),
  city: me.city,
  neighborhood: me.neighborhood,
  isPrivate: false,
  rules: '',
  cover: null,
});

const ownCover = (community: Community): Cover => {
  const { sport, id } = coverOf(community);
  return { sport, seed: id };
};

export const formOf = (community: Community): CommunityForm => ({
  ...community,
  rules: community.rules.join('\n'),
  cover: ownCover(community),
});

export const rulesOf = (text: string) =>
  [...new Set(text.split('\n').map((rule) => rule.trim()))].filter(Boolean);

/** Adds a suggested rule, or takes it away. */
export const toggleRule = (text: string, rule: string) => {
  const rules = rulesOf(text);
  return (rules.includes(rule) ? rules.filter((r) => r !== rule) : [...rules, rule]).join('\n');
};

/**
 * Pictures to choose from, those of the chosen sports first. A community keeps its own on top, and
 * the chosen one stays even when its sport goes away.
 */
export function coverOptions(
  { sports, cover }: Pick<CommunityForm, 'sports' | 'cover'>,
  current?: Community,
): Cover[] {
  const own = current ? [ownCover(current)] : [];
  const fresh = [...new Set([...sports, ...SCENES])]
    .map((sport) => ({ sport, seed: `cover:${sport}` }))
    .filter(({ seed }) => seed !== own[0]?.seed);
  const options = [...own, ...fresh].slice(0, COVERS);
  if (!cover || options.some(({ seed }) => seed === cover.seed)) return options;
  return [cover, ...options].slice(0, COVERS);
}

/** Checks the form. `community` is null while something is wrong. */
export function readCommunity(
  form: CommunityForm,
  current?: Community,
): { errors: CommunityErrors; community: CommunityInput | null } {
  const errors: CommunityErrors = {};
  const [name, description] = [form.name.trim(), form.description.trim()];
  if (name.length < 3) errors.name = e.name;
  else if (!isFreeName(name, 'group')) errors.name = copy.errors.name_reserved;
  if (!description) errors.description = e.description;
  if (form.sports.length === 0) errors.sports = e.sports;
  if (Object.keys(errors).length > 0) return { errors, community: null };
  const { kind, sports, city, neighborhood, isPrivate } = form;
  return {
    errors,
    community: {
      name,
      description,
      kind,
      sports,
      city,
      neighborhood,
      isPrivate,
      rules: rulesOf(form.rules).slice(0, MAX_RULES),
      cover: form.cover ?? coverOptions(form, current)[0],
    },
  };
}

/* ---------- Challenge ---------- */

export type Deadline = 'month' | 'weeks4' | 'weeks8';
export interface ChallengeForm {
  title: string;
  description: string;
  sport: SportId;
  unit: Challenge['unit'];
  goal: string;
  deadline: Deadline;
}
export type ChallengeErrors = Partial<Record<'title' | 'goal', string>>;

const MIN_DAYS = 7;
/** The end of the month is not offered when it is less than a week away. */
export const deadlines = (now = new Date()): Deadline[] =>
  daysLeft({ endsAt: endOfMonth(now).toISOString() }, now) >= MIN_DAYS
    ? ['month', 'weeks4', 'weeks8']
    : ['weeks4', 'weeks8'];

/** Sports measured in distance can have a goal in kilometres. */
export const unitsFor = (hasDistance: boolean): Challenge['unit'][] =>
  hasDistance ? ['km', 'h', 'workouts'] : ['h', 'workouts'];

export function readChallenge(
  form: ChallengeForm,
  communityId: string,
  now = new Date(),
): { errors: ChallengeErrors; challenge: NewChallenge | null } {
  const errors: ChallengeErrors = {};
  const title = form.title.trim();
  const goal = Number(form.goal);
  if (title.length < 3) errors.title = copy.challengeForm.errors.title;
  if (!(goal >= 1 && goal <= 5000)) errors.goal = copy.challengeForm.errors.goal;
  if (Object.keys(errors).length > 0) return { errors, challenge: null };
  const end =
    form.deadline === 'month'
      ? endOfMonth(now)
      : endOfDay(addDays(now, (form.deadline === 'weeks4' ? 28 : 56) - 1));
  return {
    errors,
    challenge: {
      communityId,
      title,
      goal,
      description: form.description.trim(),
      sport: form.sport,
      unit: form.unit,
      startsAt: startOfDay(now).toISOString(),
      endsAt: end.toISOString(),
    },
  };
}
