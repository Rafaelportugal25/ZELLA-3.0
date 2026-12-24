import { DEMO_IDS } from '@/config/routes';
import { amountText, deadlineText, paceText, percentText, periodText } from '@/lib/communities';
import {
  coverOptions,
  deadlines,
  emptyCommunity,
  formOf,
  readChallenge,
  readCommunity,
  toggleRule,
} from '@/lib/community-form';
import { rankCommunities, XP } from '@/lib/scoring';
import { services } from '@/services';
import { network } from '@/services/mock/network';
import type { NewActivity } from '@/types/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const { community } = services;
const CLUB = DEMO_IDS.rioHibrido;
const run = (km: number): NewActivity => ({
  sport: 'run',
  title: 'Corrida',
  startedAt: new Date().toISOString(),
  durationSec: km * 330,
  distanceKm: km,
  neighborhood: 'Barra da Tijuca',
  source: 'manual',
  visibility: 'public',
});

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, failing: false });
  await services.restoreDemo();
});

it('the ranking follows my workouts, for my communities only', async () => {
  const before = await community.ranking('rj');
  await services.activity.create(run(11));
  const after = await community.ranking('rj');
  const points = (rows: typeof before, id: string) =>
    rows.find((r) => r.community.id === id)!.points;
  expect(points(after, CLUB) - points(before, CLUB)).toBeCloseTo((11 * 330) / 3600);
  expect(points(after, 'c_orla_runners')).toBe(points(before, 'c_orla_runners'));
  await community.setMember('c_box_barra', false);
  expect(points(await community.ranking('rj'), 'c_box_barra')).toBe(points(before, 'c_box_barra'));
});

it('one person alone does not lead the city', async () => {
  const [first] = await community.ranking('rj');
  const solo = { ...first.community, id: 'solo', activeMembers: 1, points: 20 };
  expect(rankCommunities([first.community, solo])[0].community.id).toBe(first.community.id);
});

it('a private community receives a request, and shows no feed', async () => {
  const id = 'c_society_quinta';
  const { memberCount } = await community.byId(id);
  await community.setMember(id, true);
  expect(await community.byId(id)).toMatchObject({ role: null, isPending: true, memberCount });
  expect(await community.posts(id)).toEqual([]);
  await community.setMember(id, false);
  expect((await community.byId(id)).isPending).toBe(false);
});

it('the feed has only the sports, events and members of the community', async () => {
  const club = await community.byId(CLUB);
  const posts = await community.posts(CLUB);
  expect(posts.length).toBeGreaterThan(5);
  for (const post of posts) {
    if (post.type === 'workout') {
      expect(club.memberIds).toContain(post.authorId);
      expect(club.sports).toContain(post.activity!.sport);
    }
    if (post.type === 'checkin') expect(post.event!.communityId).toBe(CLUB);
  }
});

it('members are ranked by points, me included', async () => {
  const rows = await community.leaderboard(CLUB);
  expect(rows).toHaveLength((await community.byId(CLUB)).people.length);
  expect(rows.map((r) => r.points)).toEqual(rows.map((r) => r.points).sort((a, b) => b - a));
  const mine = rows.find((r) => r.user.id === DEMO_IDS.gabriel)!.points;
  await services.event.checkIn(DEMO_IDS.todayEvent);
  const after = await community.leaderboard(CLUB);
  expect(after.find((r) => r.user.id === DEMO_IDS.gabriel)!.points).toBe(mine + 5);
});

it('leaving a community also leaves its conversation and challenges', async () => {
  expect((await services.message.threads()).map((t) => t.id)).toContain('t_box_barra');
  await community.setChallengeJoined('ch_12_treinos', true);
  await community.setMember('c_box_barra', false);
  expect((await services.message.threads()).map((t) => t.id)).not.toContain('t_box_barra');
  await expect(services.message.thread('t_box_barra')).rejects.toThrow('not_found');
  expect((await community.challengeById('ch_12_treinos')).joined).toBe(false);
});

it('creates and edits a community, only for its founder', async () => {
  const me = await services.user.me();
  const empty = emptyCommunity(me);
  expect(Object.keys(readCommunity({ ...empty, sports: [] }).errors)).toEqual([
    'name',
    'description',
    'sports',
  ]);
  const form = {
    ...empty,
    name: ' Corrida da Praça ',
    description: 'Toda terça.',
    rules: toggleRule('Chegar cedo.\n\nChegar cedo.', 'Sem fone.'),
    cover: coverOptions(empty)[2],
  };
  const { community: input } = readCommunity(form);
  expect(input).toMatchObject({
    name: 'Corrida da Praça',
    rules: ['Chegar cedo.', 'Sem fone.'],
    cover: coverOptions(form)[2],
  });
  const { id } = await community.create(input!);
  const created = await community.byId(id);
  expect(created).toMatchObject({ role: 'founder', memberCount: 1, change: 0 });
  // Its own picture comes once, and the chosen one stays when the sports change.
  const seeds = coverOptions(formOf(created), created).map((c) => c.seed);
  expect(new Set(seeds).size).toBe(4);
  expect(coverOptions({ ...form, sports: ['swim', 'tennis', 'soccer', 'run'] })).toContainEqual(
    form.cover,
  );
  // Editing without touching the cover keeps it.
  const edited = readCommunity({ ...formOf(created), name: 'Praça Run' }, created).community!;
  expect(edited.cover).toEqual(input!.cover);
  await community.update(id, edited);
  expect((await community.byId(id)).name).toBe('Praça Run');
  await expect(community.update('c_orla_runners', edited)).rejects.toThrow('not_allowed');
});

it('finishing a challenge gives XP once', async () => {
  const xp = async () => (await services.user.me()).xp;
  const start = await xp();
  expect((await services.activity.create(run(10))).completed).toEqual([]);
  expect((await services.activity.create(run(13))).completed).toEqual([DEMO_IDS.challenge]);
  expect(await xp()).toBe(start + 2 * XP.workout + XP.challenge);
  expect((await services.activity.create(run(5))).completed).toEqual([]);
  await community.setChallengeJoined(DEMO_IDS.challenge, false);
  expect(await community.setChallengeJoined(DEMO_IDS.challenge, true)).toEqual({
    completed: false,
  });
  expect(await xp()).toBe(start + 3 * XP.workout + XP.challenge);
});

it('coming back to a community does not bring its challenges along', async () => {
  await community.setChallengeJoined('ch_subida', true);
  await community.setMember('c_pedal_vista', false);
  await community.setMember('c_pedal_vista', true);
  expect((await community.challengeById('ch_subida')).joined).toBe(false);
});

it('old workouts leave the ranking, and muted people leave the feed', async () => {
  const points = async () =>
    (await community.ranking('rj')).find((r) => r.community.id === CLUB)!.points;
  const before = await points();
  const startedAt = new Date(Date.now() - 40 * 86_400_000).toISOString();
  await services.activity.create({ ...run(10), startedAt });
  expect(await points()).toBe(before);
  const { authorId } = (await community.posts(CLUB)).find((p) => p.authorId !== DEMO_IDS.gabriel)!;
  await services.feed.mute(authorId, true);
  expect((await community.posts(CLUB)).map((p) => p.authorId)).not.toContain(authorId);
});

it('joining a challenge also joins its community, unless it is private', async () => {
  await community.setChallengeJoined('ch_subida', true);
  expect((await community.byId('c_pedal_vista')).role).toBe('member');
  expect((await community.challengeById('ch_subida')).joined).toBe(true);
});

it('a new challenge starts at zero and counts from today', async () => {
  const form = {
    title: '20 km',
    description: '',
    sport: 'run' as const,
    unit: 'km' as const,
    goal: '20',
    deadline: 'weeks4' as const,
  };
  expect(Object.keys(readChallenge({ ...form, title: '', goal: '0' }, CLUB).errors)).toEqual([
    'title',
    'goal',
  ]);
  // What was done before it existed does not count.
  await services.activity.create(run(21));
  const { challenge } = readChallenge(form, CLUB);
  const { id } = await community.createChallenge(challenge!);
  expect(await community.challengeById(id)).toMatchObject({
    joined: true,
    myProgress: 0,
    communityGoal: 20 * 38,
  });
  await services.activity.create(run(8));
  expect(await community.challengeById(id)).toMatchObject({ myProgress: 8, communityProgress: 8 });
  expect((await community.challenges(CLUB)).map((c) => c.id)).toContain(id);
  await expect(
    community.createChallenge({ ...challenge!, communityId: 'c_orla_runners' }),
  ).rejects.toThrow('not_allowed');
});

it('says dates and amounts the way people do', async () => {
  const startsAt = new Date(2026, 11, 1).toISOString();
  const endsAt = new Date(2026, 11, 31, 23, 59, 59).toISOString();
  expect(periodText({ startsAt, endsAt })).toBe('1 a 31 de dez');
  expect(periodText({ startsAt, endsAt: new Date(2027, 0, 9).toISOString() })).toBe(
    '1 de dez a 9 de jan',
  );
  expect(deadlineText({ endsAt }, new Date(2026, 11, 22, 10))).toBe('Faltam 9 dias');
  expect(deadlineText({ endsAt }, new Date(2026, 11, 31, 10))).toBe('Termina hoje');
  expect(deadlineText({ endsAt }, new Date(2027, 0, 1))).toBe('Encerrado');
  expect([29, 57, 58, 99.9].map((v) => percentText(v, 100))).toEqual(['29%', '57%', '58%', '99%']);
  expect(amountText(1, 'workouts')).toBe('1 treino');
  expect(amountText(6.54, 'h')).toBe('6,5 h');
  const challenge = { ...(await community.challengeById(DEMO_IDS.challenge)), endsAt };
  expect(paceText(challenge, new Date(2026, 11, 22, 10))).toBe(
    'Faltam 22 km. Dá 2,2 km por dia até o fim.',
  );
  expect(deadlines(new Date(2026, 11, 10))).toContain('month');
  expect(deadlines(new Date(2026, 11, 28))).not.toContain('month');
});
