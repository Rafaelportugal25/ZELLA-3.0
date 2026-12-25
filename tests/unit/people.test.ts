import { DEMO_IDS } from '@/config/routes';
import { distanceBetween } from '@/data/places';
import { shortWhen } from '@/lib/dates';
import {
  filterPeople,
  NO_PEOPLE_FILTERS,
  routineText,
  trainingPartner,
  type PeopleFilters,
} from '@/lib/people';
import { replyTo } from '@/lib/replies';
import { services, type ChatEvent } from '@/services';
import { network } from '@/services/mock/network';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const JULIANA = DEMO_IDS.thread;

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, replyMs: 20, failing: false });
  await services.restoreDemo();
});

it('measures the way between neighborhoods, not between cities', () => {
  const at = (neighborhood: string, city: 'rj' | 'sp' = 'rj') => ({ city, neighborhood });
  expect(distanceBetween(at('Leblon'), at('Leblon'))).toBe(0);
  expect(distanceBetween(at('Leblon'), at('Ipanema'))).toBe(2);
  expect(distanceBetween(at('Barra da Tijuca'), at('Recreio'))).toBe(10);
  expect(distanceBetween(at('Leblon'), at('Moema', 'sp'))).toBeNull();
});

it('filters people by sport, level, distance and time', async () => {
  const me = await services.user.me();
  const people = (await services.connection.suggestions()).items;
  const check = (
    changes: Partial<PeopleFilters>,
    test: (u: (typeof people)[number]) => boolean,
  ) => {
    const result = filterPeople(people, me, { ...NO_PEOPLE_FILTERS, ...changes });
    expect(result.length).toBeGreaterThan(0);
    expect(result).toEqual(people.filter(test));
  };
  check({}, () => true);
  check({ sport: 'run' }, (u) => u.sports.includes('run'));
  check({ level: 'beginner' }, (u) => u.level === 'beginner');
  check({ time: 'evening' }, (u) => u.times.includes('evening'));
  check({ reach: 'city' }, (u) => u.city === 'rj');
  check({ reach: 'near' }, (u) => (distanceBetween(me, u) ?? 99) <= 10);
});

it('suggests a training partner with a true reason', async () => {
  const me = await services.user.me();
  const partner = trainingPartner(me, (await services.connection.suggestions()).items);
  expect(partner?.user.id).toBe('u_marina');
  expect(partner?.reason).toBe('Tem o seu ritmo nos 10 km e treina no mesmo horário que você.');
  expect(routineText(me, partner!.user)).toMatch(/^Treina de manhã e à noite · \d+ km de você$/);
  expect(trainingPartner(me, [])).toBeNull();
});

it('takes a request back and ends a connection', async () => {
  await services.connection.request('u_marina');
  await services.connection.remove('u_marina');
  expect((await services.user.byId('u_marina')).connection).toBe('none');
  await services.connection.remove(DEMO_IDS.juliana);
  expect((await services.user.me()).connectionsCount).toBe(213);
  expect((await services.connection.network()).map((u) => u.id)).not.toContain(DEMO_IDS.juliana);
});

it('some people type, then answer; the answer is new until it is read', async () => {
  const events: ChatEvent['type'][] = [];
  const stop = services.message.listen((event) => events.push(event.type));
  await services.message.markRead(JULIANA);
  await services.message.send(JULIANA, 'Bora?');
  let messages = (await services.message.messages(JULIANA)).items;
  expect(messages.at(-1)).toMatchObject({ text: 'Bora?', isMine: true, isSeen: false });
  // A second message in a row does not get a second answer.
  await services.message.send(JULIANA, 'Sábado cedo');
  await pause(60);
  stop();
  expect(events).toEqual(['typing', 'message']);
  messages = (await services.message.messages(JULIANA)).items;
  expect(messages.at(-1)).toMatchObject({ text: 'Bora! Te vejo lá 🙌', isMine: false });
  expect(messages.at(-2)).toMatchObject({ isSeen: true });
  expect((await services.message.thread(JULIANA)).unread).toBe(1);
  await pause(2);
  await services.message.markRead(JULIANA);
  expect((await services.message.thread(JULIANA)).unread).toBe(0);
});

it('no answer arrives after the demo is restored', async () => {
  await services.message.send(JULIANA, 'Oi');
  await services.restoreDemo();
  await pause(40);
  expect((await services.message.messages(JULIANA)).items.at(-1)?.text).toContain('Vou ao Rio');
});

it('cards carry what they show, and answers fit them', async () => {
  const thread = await services.message.threadWith('u_sandra');
  expect((await services.message.messages(thread)).items).toEqual([]);
  expect((await services.message.thread(thread)).title).toBe('Sandra Moraes');
  await services.message.send(thread, '', { kind: 'event', id: DEMO_IDS.goalEvent });
  await services.message.send(thread, '', { kind: 'activity', id: 'a_gabriel_pr_10k' });
  await services.message.send(thread, '', { kind: 'post', id: 'gone' });
  const [event, activity, gone] = (await services.message.messages(thread)).items;
  expect(event.event?.id).toBe(DEMO_IDS.goalEvent);
  expect(activity.activity?.id).toBe('a_gabriel_pr_10k');
  expect(gone.post).toBeUndefined();
  await pause(40);
  expect((await services.message.messages(thread)).items).toHaveLength(3); // Sandra does not answer.

  const card = { attachment: { kind: 'activity' as const, id: 'x' } };
  expect(replyTo(['u_andre'], card, 0)?.text).toContain('execução');
  expect(replyTo(['u_andre'], {}, 0)?.text).not.toBe(replyTo(['u_andre'], {}, 1)?.text);
});

it('reacts to a message, and unknown conversations do not exist', async () => {
  const last = (await services.message.messages(JULIANA)).items.at(-1)!;
  await services.message.react(last.id, '🔥');
  expect((await services.message.messages(JULIANA)).items.at(-1)?.reaction).toBe('🔥');
  await services.message.react(last.id, undefined);
  expect((await services.message.messages(JULIANA)).items.at(-1)?.reaction).toBeUndefined();
  await expect(services.message.thread('t_nada')).rejects.toThrow('not_found');
  await expect(services.message.send('t_nada', 'Oi')).rejects.toThrow('not_found');
});

it('dates of the inbox get shorter with age', () => {
  const now = new Date(2026, 10, 18, 12);
  expect(shortWhen(new Date(2026, 10, 18, 9, 5), now)).toBe('09:05');
  expect(shortWhen(new Date(2026, 10, 17, 23), now)).toBe('ontem');
  expect(shortWhen(new Date(2026, 10, 14, 9), now)).toBe('sáb');
  expect(shortWhen(new Date(2026, 9, 2, 9), now)).toBe('02/10');
});
