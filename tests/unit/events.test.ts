import { addDays } from 'date-fns';

import { DEMO_IDS } from '@/config/routes';
import { emptyEvent, readEvent } from '@/lib/event-form';
import {
  buildElevation,
  eventSections,
  eventStep,
  isDoorOpen,
  filterEvents,
  goingText,
  kmOf,
  maskTime,
  monthWeeks,
  NO_FILTERS,
  openLot,
  withTime,
} from '@/lib/events';
import { services } from '@/services';
import { network } from '@/services/mock/network';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const list = async () => (await services.event.list({ city: 'rj' })).items;

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, failing: false });
  await services.restoreDemo();
});

it('reads the distance of a race, and only kilometres', () => {
  expect(kmOf('21 km')).toBe(21);
  expect(kmOf('8 km + 8 estações')).toBe(8);
  expect(kmOf('50 a 400 m')).toBeNull();
  expect(kmOf(undefined)).toBeNull();
});

it('filters by sport, day, distance, price, level and connections', async () => {
  const events = await list();
  const check = (changes: object, test: (e: (typeof events)[number]) => boolean) => {
    const result = filterEvents(events, { ...NO_FILTERS, ...changes });
    expect(result.length).toBeGreaterThan(0);
    expect(result).toEqual(events.filter(test));
  };
  expect(filterEvents(events, NO_FILTERS)).toEqual(events);
  check({ sport: 'run' }, (e) => e.sport === 'run');
  check({ price: 'free' }, (e) => openLot(e).price === 0);
  check({ price: 'upTo200' }, (e) => openLot(e).price <= 200);
  check({ distance: 'short' }, (e) => (kmOf(e.distance) ?? 99) <= 10);
  check({ level: 'advanced' }, (e) => e.level === 'all' || e.level === 'advanced');
  check({ connectionsOnly: true }, (e) => e.connectionsGoing.length > 0);
  const day = new Date();
  check({ day }, (e) => new Date(e.startsAt).toDateString() === day.toDateString());
});

it('groups what is ahead, in order and without losing any', async () => {
  const events = await list();
  const sections = eventSections(events, new Date());
  expect(sections.map((s) => s.id)).toEqual(['week', 'month', 'quarter']);
  expect(sections.flatMap((s) => s.events)).toEqual(events);
});

it('walks from "Eu vou" to registration', async () => {
  const id = 'e_meia_orla';
  const now = new Date();
  const step = async () => eventStep(await services.event.byId(id), now);
  expect(await step()).toBe('going');
  await services.event.setGoing(id, true);
  expect(await step()).toBe('register');

  const event = await services.event.byId(id);
  const soldOut = event.lots.find((lot) => lot.soldOut)!;
  await expect(services.event.register(id, soldOut.id)).rejects.toThrow('not_allowed');
  await services.event.register(id, openLot(event).id);
  expect(await step()).toBe('confirmed');
  expect((await services.event.byId(id)).goingCount).toBe(event.goingCount);

  // Giving up also drops the registration.
  await services.event.setGoing(id, false);
  expect(await services.event.byId(id)).toMatchObject({ isGoing: false, registeredLotId: null });
  expect(eventStep(event, addDays(new Date(event.startsAt), 1))).toBe('over');
});

it('the check-in gives points, and reaches the feed only when shared, once', async () => {
  const id = DEMO_IDS.todayEvent;
  const step = async () => eventStep(await services.event.byId(id), new Date());
  const mine = async () =>
    (await services.feed.byAuthor('me')).filter((p) => p.type === 'checkin' && p.event?.id === id);
  expect(await step()).toBe('checkin');
  await expect(services.event.shareCheckIn(id)).rejects.toThrow('not_allowed');
  expect(await services.event.checkIn(id)).toEqual({
    status: 'done',
    communities: (await services.community.list({ mine: true })).length,
  });
  expect(await step()).toBe('done');
  expect(await mine()).toHaveLength(0);
  await services.event.shareCheckIn(id);
  await services.event.shareCheckIn(id);
  expect(await mine()).toHaveLength(1);
});

it('lists who goes with the connections first', async () => {
  const me = await services.user.me();
  const people = await services.event.people(DEMO_IDS.goalEvent);
  const isClose = people.map((u) => u.id === me.id || me.connectionIds.includes(u.id));
  expect(isClose.indexOf(false)).toBe(isClose.filter(Boolean).length);
});

it('a founder creates an event; nobody else can', async () => {
  const community = await services.community.byId(DEMO_IDS.rioHibrido);
  const form = emptyEvent(community);
  expect(Object.keys(readEvent(form).errors).sort()).toEqual([
    'date',
    'description',
    'name',
    'time',
    'venue',
  ]);
  const day = addDays(new Date(), 3);
  const date = [day.getDate(), day.getMonth() + 1, day.getFullYear()]
    .map((n) => String(n).padStart(2, '0'))
    .join('/');
  const { event } = readEvent({
    ...form,
    date,
    name: 'Treinão de teste',
    time: '06:30',
    venue: 'Posto 4',
    distance: '7,5',
    description: 'Ritmo leve.',
  });
  const created = await services.event.create(event!);
  expect(await services.event.byId(created.id)).toMatchObject({
    isGoing: true,
    goingCount: 1,
    distance: '7,5 km',
    city: 'rj',
  });
  expect((await services.event.agenda()).map((e) => e.id)).toContain(created.id);
  expect((await list()).map((e) => e.id)).toContain(created.id);
  await expect(services.event.create({ ...event!, communityId: 'c_orla_runners' })).rejects.toThrow(
    'not_allowed',
  );
});

it('draws a course that climbs what it says', () => {
  const climb = (values: number[]) =>
    values.slice(1).reduce((sum, v, i) => sum + Math.max(0, v - values[i]), 0);
  const course = buildElevation({ id: 'x', elevationM: 380 });
  expect(Math.min(...course)).toBe(0);
  expect(Math.abs(climb(course) - 380)).toBeLessThan(20);
  const uphill = buildElevation({ id: 'x', elevationM: 380, uphill: true });
  expect(uphill).toEqual([...uphill].sort((a, b) => a - b));
  expect(uphill[uphill.length - 1]).toBe(380);
});

it('helpers: names, calendar and time', () => {
  expect(goingText([{ name: 'Juliana Prado' }])).toBe('Juliana vai');
  expect(goingText([{ name: 'Juliana Prado' }, { name: 'B' }])).toBe(
    'Juliana e mais 1 conexão vão',
  );
  // February 2027 starts on a Monday and has exactly four weeks.
  const weeks = monthWeeks(new Date(2027, 1, 10));
  expect(weeks).toHaveLength(4);
  expect(weeks[0][0]?.getDate()).toBe(1);
  expect(monthWeeks(new Date(2027, 7, 1))[0].filter(Boolean)).toHaveLength(1);
  expect(maskTime('0630')).toBe('06:30');
  expect(withTime(new Date(), '25:00')).toBeNull();
  expect(withTime(new Date(), '06:30')?.getHours()).toBe(6);
});

test('the door follows the clock of the server, also around midnight', () => {
  const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute);
  const event = { startsAt: at(10, 0, 30).toISOString(), endsAt: at(10, 3).toISOString() };
  expect(isDoorOpen(event, at(9, 22))).toBe(false);
  expect(isDoorOpen(event, at(9, 23))).toBe(true);
  expect(isDoorOpen(event, at(10, 4, 59))).toBe(true);
  expect(isDoorOpen(event, at(10, 5, 1))).toBe(false);
});
