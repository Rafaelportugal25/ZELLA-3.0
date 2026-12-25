import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEMO_IDS } from '@/config/routes';
import { getSeed } from '@/data';
import { services } from '@/services';
import { network } from '@/services/mock/network';
import { usePlanStore } from '@/store/plan';
import { usePrefs } from '@/store/prefs';
import { useSocial } from '@/store/social';
import type { NewActivity } from '@/types/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const run = (extra: Partial<NewActivity> = {}): NewActivity => ({
  sport: 'run',
  title: 'Corrida',
  startedAt: new Date().toISOString(),
  durationSec: 3600,
  distanceKm: 11,
  neighborhood: 'Barra da Tijuca',
  source: 'manual',
  visibility: 'public',
  ...extra,
});
const club = async () =>
  (await services.community.ranking('rj')).find((r) => r.community.id === DEMO_IDS.rioHibrido)!;

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, replyMs: 20, failing: false });
  await services.restoreDemo();
});

it('starts with the demo contract', async () => {
  const me = await services.user.me();
  expect(me).toMatchObject({ id: DEMO_IDS.gabriel, isPro: false, connectionsCount: 214 });
  expect(await services.user.streak()).toBe(12);
  expect((await services.connection.requests()).map((u) => u.id)).toEqual([DEMO_IDS.lucas]);
  expect((await services.event.byId(DEMO_IDS.goalEvent)).connectionsGoing).toHaveLength(6);
  expect((await services.community.challengeById(DEMO_IDS.challenge)).myProgress).toBe(78);
  expect((await club()).position).toBe(2);
});

it('pages the whole feed without repeating posts', async () => {
  const ids: string[] = [];
  let cursor: string | null | undefined;
  while (cursor !== null) {
    const page = await services.feed.list('forYou', cursor);
    ids.push(...page.items.map((p) => p.id));
    cursor = page.nextCursor;
  }
  expect(ids).toHaveLength(getSeed().posts.length);
  expect(new Set(ids).size).toBe(ids.length);
});

it('kudos and comments change the post and can be undone', async () => {
  const before = await services.feed.byId(DEMO_IDS.post);
  await services.feed.setKudos(before.id, true);
  await services.feed.setKudos(before.id, true);
  await services.feed.addComment(before.id, ' Valeu! ');
  const after = await services.feed.byId(before.id);
  expect(after).toMatchObject({
    hasKudos: true,
    kudosCount: before.kudosCount + 1,
    commentCount: before.commentCount + 1,
  });
  expect((await services.feed.comments(before.id)).items.at(-1)!.text).toBe('Valeu!');
  await services.feed.setKudos(before.id, false);
  expect((await services.feed.byId(before.id)).kudosCount).toBe(before.kudosCount);
});

it('a published workout reaches feed, profile, streak, XP, ranking and challenge', async () => {
  const [me, before] = [await services.user.me(), await club()];
  const { post } = await services.activity.create(run());
  expect((await services.feed.list('forYou')).items[0].id).toBe(post!.id);
  const after = await services.user.me();
  expect(after.stats.workouts).toBe(me.stats.workouts + 1);
  expect(after.stats.km).toBe(me.stats.km + 11);
  expect(after.xp).toBe(me.xp + 40);
  expect(await services.user.streak()).toBe(13);
  expect((await club()).points).toBe(before.points + 1);
  expect((await services.community.challengeById(DEMO_IDS.challenge)).myProgress).toBe(89);
});

it('a private workout counts but is not posted', async () => {
  expect((await services.activity.create(run({ visibility: 'private' }))).post).toBeNull();
  expect((await services.activity.byUser('me'))[0].visibility).toBe('private');
});

it('check-in works once, only on the day, and lifts the club to first place', async () => {
  await expect(services.event.checkIn(DEMO_IDS.goalEvent)).rejects.toThrow('not_allowed');
  await services.event.checkIn(DEMO_IDS.todayEvent);
  await services.event.checkIn(DEMO_IDS.todayEvent);
  expect((await services.event.byId(DEMO_IDS.todayEvent)).checkedInAt).not.toBeNull();
  await services.activity.create(run());
  expect(await club()).toMatchObject({ position: 1, points: 418 });
  expect((await services.user.me()).xp).toBe(2780 + 60 + 40);
});

it('"Eu vou" fills the agenda and the guest list, both ways', async () => {
  const id = 'e_meia_orla';
  const before = await services.event.byId(id);
  await services.event.setGoing(id, true);
  expect((await services.event.agenda()).map((e) => e.id)).toContain(id);
  expect((await services.event.byId(id)).goingCount).toBe(before.goingCount + 1);
  await services.event.setGoing(id, false);
  expect(await services.event.byId(id)).toEqual(before);
  // Leaving an event he was already in lowers the count.
  const goal = await services.event.byId(DEMO_IDS.goalEvent);
  await services.event.setGoing(goal.id, false);
  expect((await services.event.byId(goal.id)).goingCount).toBe(goal.goingCount - 1);
});

it('accepting and declining requests', async () => {
  await services.connection.answer(DEMO_IDS.lucas, true);
  expect((await services.user.me()).connectionsCount).toBe(215);
  expect(await services.user.byId(DEMO_IDS.lucas)).toMatchObject({
    connection: 'connected',
    isFollowing: true,
  });
  expect(await services.connection.requests()).toEqual([]);
  const [someone] = (await services.connection.suggestions()).items;
  await services.connection.request(someone.id);
  expect((await services.user.byId(someone.id)).connection).toBe('sent');
});

it('joins and leaves communities; the founder stays', async () => {
  const before = await services.community.byId('c_orla_runners');
  await services.community.setMember(before.id, true);
  expect(await services.community.byId(before.id)).toMatchObject({
    role: 'member',
    memberCount: before.memberCount + 1,
  });
  await services.community.setMember(before.id, false);
  expect((await services.community.byId(before.id)).memberCount).toBe(before.memberCount);
  await expect(services.community.setMember(DEMO_IDS.rioHibrido, false)).rejects.toThrow(
    'not_allowed',
  );
});

it('messages: reading, sending and starting a thread', async () => {
  const unread = async () =>
    (await services.message.threads()).reduce((sum, t) => sum + t.unread, 0);
  expect(await unread()).toBe(3);
  await services.message.markRead(DEMO_IDS.thread);
  expect(await unread()).toBe(2);
  expect(await services.message.threadWith(DEMO_IDS.juliana)).toBe(DEMO_IDS.thread);
  const id = await services.message.threadWith('u_sandra');
  await services.message.send(id, 'Oi, Sandra!');
  expect((await services.message.threads())[0]).toMatchObject({ id, title: 'Sandra Moraes' });
  expect(await services.message.threadWith('u_sandra')).toBe(id);
});

it('each paywall trigger opens once, never for Pro, and again after a reset', async () => {
  expect(await services.pro.claimPaywall('goal_race')).toBe(true);
  expect(await services.pro.claimPaywall('goal_race')).toBe(false);
  await services.pro.setPro(true);
  expect(await services.pro.claimPaywall('challenge_done')).toBe(false);
  await services.restoreDemo();
  expect(await services.pro.claimPaywall('goal_race')).toBe(true);
});

it('the week has seven days and remembers changes', async () => {
  const week = await services.plan.week();
  expect(week).toHaveLength(7);
  const today = week.find((d) => new Date(d.date).toDateString() === new Date().toDateString())!;
  expect(today.workout).toMatchObject({ title: 'Intervalado de estações' });
  expect(today.workout!.blocks.reduce((sum, b) => sum + b.minutes, 0)).toBe(55);
  await services.plan.updateDay(today.date, { locked: true });
  expect((await services.plan.week()).find((d) => d.date === today.date)!.locked).toBe(true);
});

const TODAY = () => new Date().toISOString();
const today = async () => (await services.plan.days(TODAY(), 1))[0];
const ask = async (text: string) => {
  const steps: string[] = [];
  await services.coach.send(text, (step) => steps.push(step));
  return { steps, answer: (await services.coach.messages()).at(-1)! };
};

it('plan: free has the model week; Pro adjusts today to the recovery', async () => {
  expect((await today()).adjustment).toBeUndefined();
  await services.health.simulateRecovery(28);
  expect((await today()).workout!.title).toBe('Intervalado de estações');
  await services.pro.setPro(true);
  expect(await today()).toMatchObject({
    workout: { title: 'Mobilidade', zone: 1 },
    adjustment: { kind: 'swapped', recovery: 28 },
  });
  await services.health.simulateRecovery(52);
  expect((await today()).workout!.zone).toBe(3);
  await services.health.simulateRecovery(null);
  expect((await today()).adjustment).toMatchObject({ kind: 'kept', recovery: 87 });
  expect((await services.plan.overview()).race).toMatchObject({ daysLeft: 23 });
});

it('plan: a done or locked session stays as it was, and can be released', async () => {
  await services.pro.setPro(true);
  const { date } = await today();
  await services.plan.updateDay(date, { locked: true });
  await services.health.simulateRecovery(28);
  expect((await today()).workout!.title).toBe('Intervalado de estações');
  await services.plan.updateDay(date, { locked: false });
  expect((await today()).workout!.title).toBe('Mobilidade');
  await services.plan.updateDay(date, { isDone: true });
  await services.health.simulateRecovery(null);
  expect(await today()).toMatchObject({ status: 'done', workout: { title: 'Mobilidade' } });
  await services.plan.updateDay(date, { isDone: false });
  expect(await today()).toMatchObject({
    status: 'planned',
    workout: { title: 'Intervalado de estações' },
  });
});

it('coach: only for Pro', async () => {
  await expect(ask('Estou cansado hoje')).rejects.toMatchObject({ code: 'not_allowed' });
  expect(await services.coach.messages()).toEqual([]);
});

it('coach: proposes, applies and undoes', async () => {
  await services.pro.setPro(true);
  const before = await services.plan.days(TODAY(), 14);
  const { steps, answer } = await ask('Estou cansado hoje');
  expect(steps).toHaveLength(3);
  expect(answer.status).toBe('pending');
  // Nothing changes until the person says so.
  expect(await services.plan.days(TODAY(), 14)).toEqual(before);

  await services.coach.apply(answer.id);
  expect(await today()).toMatchObject({ isChanged: true, workout: { title: 'Mobilidade' } });
  await expect(services.coach.apply(answer.id)).rejects.toMatchObject({ code: 'not_allowed' });

  // Without Pro the week is the model one again; the change waits.
  await services.pro.setPro(false);
  expect((await today()).workout!.title).toBe('Intervalado de estações');
  await services.pro.setPro(true);

  await services.coach.undo(answer.id);
  expect(await services.plan.days(TODAY(), 14)).toEqual(before);
  expect((await services.coach.messages()).at(-1)!.status).toBe('undone');
  await services.coach.apply(answer.id);
  expect((await today()).workout!.title).toBe('Mobilidade');
});

it('coach: changes are undone from the last one, and a new version retires the old', async () => {
  await services.pro.setPro(true);
  const first = (await ask('Estou cansado hoje')).answer;
  const second = (await ask('Tenho uma prova em 8 semanas')).answer;
  await expect(services.coach.apply(first.id)).rejects.toMatchObject({ code: 'not_allowed' });
  await services.coach.apply(second.id);
  const third = (await ask('Quero hoje mais leve')).answer;
  await services.coach.apply(third.id);
  await expect(services.coach.undo(second.id)).rejects.toMatchObject({ code: 'not_allowed' });
  expect((await services.plan.overview()).race).toMatchObject({ daysLeft: 56 });
  await services.coach.undo(third.id);
  await services.coach.undo(second.id);
  expect((await services.plan.overview()).race).toMatchObject({
    daysLeft: 23,
    eventId: DEMO_IDS.goalEvent,
  });
});

it('coach: a day locked after the proposal does not change', async () => {
  await services.pro.setPro(true);
  const { answer } = await ask('Estou cansado hoje');
  await services.plan.updateDay((await today()).date, { locked: true });
  await services.coach.apply(answer.id);
  expect((await today()).workout!.title).toBe('Intervalado de estações');
});

it('plan: a new account trains its own sports and has no missed days', async () => {
  await services.auth.signUp({
    name: 'Ana Lima',
    email: 'ana@exemplo.com',
    password: 'segredo123',
    birthDate: '1996-04-10',
  });
  await services.user.update({ sports: ['swim'], level: 'beginner', times: ['early'] });
  const week = await services.plan.week();
  expect(week.some((day) => day.status === 'missed')).toBe(false);
  const month = await services.plan.days(TODAY(), 28);
  expect(new Set(month.flatMap((day) => day.workout?.sport ?? []))).toEqual(new Set(['swim']));
});

it('devices: no device, no health data; connecting reports each step', async () => {
  expect(await services.health.history(90)).toHaveLength(90);
  await services.health.disconnect('whoop');
  expect(await services.health.history(90)).toEqual([]);
  const steps: string[] = [];
  await services.health.connect('garmin', (s) => steps.push(s));
  expect(steps).toEqual(['connecting', 'importing', 'connected']);
  expect(await services.health.history(7)).toHaveLength(7);
});

it('search ignores accents and case', async () => {
  const { people, events } = await services.search.search('leticia');
  expect(people.map((u) => u.id)).toContain('u_leticia');
  expect(events).toEqual([]);
  expect((await services.search.search('  ')).people).toEqual([]);
});

it('a new account starts empty and inherits nothing from the demo', async () => {
  await services.feed.setKudos(DEMO_IDS.post, true);
  await services.auth.signUp({
    name: 'Nina Prado',
    email: 'nina@example.com',
    password: '12345678',
    birthDate: '1996-04-10',
  });
  expect(await services.user.me()).toMatchObject({
    name: 'Nina Prado',
    connectionsCount: 0,
    xp: 0,
  });
  expect(await services.connection.requests()).toEqual([]);
  expect(await services.message.threads()).toEqual([]);
  expect(await services.health.history(90)).toEqual([]);
  expect((await services.feed.byId(DEMO_IDS.post)).hasKudos).toBe(false);
  await services.auth.signOut();
  await expect(services.user.me()).rejects.toThrow('signed_out');
});

it('actions are written to disk and a reset clears everything', async () => {
  await services.feed.setKudos(DEMO_IDS.post, true);
  const saved = JSON.parse((await AsyncStorage.getItem('zella.social'))!);
  expect(saved.state.kudos).toEqual({ [DEMO_IDS.post]: true });

  await services.pro.setPro(true);
  usePrefs.setState({ theme: 'light' });
  await services.restoreDemo();
  expect(useSocial.getState().kudos).toEqual({});
  expect(usePlanStore.getState().isPro).toBe(false);
  expect(usePrefs.getState().theme).toBe('dark');
});

it('reports a network failure instead of returning nothing', async () => {
  network.failing = true;
  await expect(services.feed.list('forYou')).rejects.toThrow('network');
  await expect(services.user.byId('nobody')).rejects.toThrow('network');
  network.failing = false;
  await expect(services.user.byId('nobody')).rejects.toThrow('not_found');
});

it('signing out keeps the account, and only its e-mail opens it again', async () => {
  await services.auth.signUp({
    name: 'Nina Prado',
    email: 'nina@example.com',
    password: '12345678',
    birthDate: '1996-04-10',
  });
  await services.user.update({ sports: ['swim'], neighborhood: 'Ipanema' });
  await services.auth.completeOnboarding();
  await services.auth.signOut();
  await expect(services.auth.signIn('other@example.com', '123456')).rejects.toThrow('not_found');
  expect(await services.auth.signIn('nina@example.com', '123456')).toEqual({
    isDemo: false,
    onboarded: true,
  });
  expect((await services.user.me()).headline).toBe('Natação · Ipanema');
  expect(await AsyncStorage.getItem('zella.session')).not.toContain('123456');

  await services.auth.signInAsDemo();
  expect(await services.user.me()).toMatchObject({ name: 'Gabriel Moura', connectionsCount: 214 });
});

it('search finds by sport, leaves muted people out and keeps a short history', async () => {
  const found = await services.search.search('beach tennis');
  for (const kind of ['people', 'communities', 'events', 'posts'] as const)
    expect(found[kind].length).toBeGreaterThan(0);

  const { authorId } = found.posts[0];
  await services.feed.mute(authorId, true);
  expect((await services.feed.muted()).map(({ id }) => id)).toEqual([authorId]);
  const { posts } = await services.search.search('beach tennis');
  expect(posts.some((post) => post.authorId === authorId)).toBe(false);
  await services.feed.mute(authorId, false);
  expect(await services.feed.muted()).toEqual([]);

  for (const query of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', ' Ípanema ', 'ipanema'])
    await services.search.remember(query);
  const recent = await services.search.recent();
  expect(recent).toHaveLength(8);
  expect(recent.slice(0, 2)).toEqual(['ipanema', 'i']);
  await services.search.forget('i');
  expect(await services.search.recent()).not.toContain('i');
  await services.search.forget();
  expect(await services.search.recent()).toEqual([]);
});

it('notifications: reading one, a request that was answered, then all of them', async () => {
  const unread = async () => (await services.notification.list()).items.filter((n) => !n.read);
  const [first] = await unread();
  expect(first.actor?.connection).toBe('received');
  await services.connection.answer(first.actor!.id, true);
  await services.notification.markRead(first.id);
  expect(await unread()).toHaveLength(4);
  expect((await services.notification.list()).items[0].actor?.connection).toBe('connected');
  await services.notification.markAllRead();
  expect(await unread()).toEqual([]);
});
