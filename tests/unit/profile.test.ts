import AsyncStorage from '@react-native-async-storage/async-storage';
import { subDays } from 'date-fns';

import { DEMO_IDS } from '@/config/routes';
import { getSeed } from '@/data';
import { bestHour, comparePeers, PERIODS, sportHours, yearHours } from '@/lib/insights';
import { bestRecord, byMonth, canSee, recordValue, visibilityOf } from '@/lib/profile';
import { linksOf, profileFormOf, readProfile } from '@/lib/profile-form';
import { services } from '@/services';
import { network } from '@/services/mock/network';
import type { Activity } from '@/types/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, replyMs: 20, failing: false });
  await services.restoreDemo();
});
afterAll(() => AsyncStorage.clear());

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const activity = (extra: Partial<Activity>) =>
  ({ sport: 'run', durationSec: 3600, startedAt: new Date().toISOString(), ...extra }) as Activity;

describe('who sees what', () => {
  it('health starts private and the rest public', () => {
    expect(visibilityOf({}, 'health')).toBe('private');
    expect(visibilityOf({}, 'records')).toBe('public');
  });
  it.each([
    ['public', 'none', true],
    ['connections', 'none', false],
    ['connections', 'sent', false],
    ['connections', 'connected', true],
    ['private', 'connected', false],
  ] as const)('%s for a person whose connection is %s: %s', (records, connection, expected) => {
    const user = { visibility: { records }, connection, isMe: false };
    expect(canSee(user, 'records')).toBe(expected);
    expect(canSee({ ...user, isMe: true }, 'records')).toBe(true);
  });
});

describe('records and months', () => {
  it('shows the best record of the main sport, written for its kind', async () => {
    const me = await services.user.me();
    expect(bestRecord(me)?.sport).toBe('hyrox');
    expect(bestRecord({ records: [], sports: ['run'] })).toBeUndefined();
    expect(recordValue({ kind: 'weight', value: 120 })).toBe('120 kg');
    expect(recordValue({ kind: 'time', value: 2650 })).toBe('44:10');
  });
  it('groups by month and keeps the order', () => {
    const entries = ['2026-12-20', '2026-12-02', '2026-11-30'].map((day) => ({
      createdAt: `${day}T12:00:00.000Z`,
    }));
    expect(byMonth(entries).map(({ key, items }) => [key, items.length])).toEqual([
      ['2026-12', 2],
      ['2026-11', 1],
    ]);
  });
});

describe('profile form', () => {
  it('cleans the addresses and drops the repeated ones', () => {
    expect(linksOf('https://site.com/eu/ \n site.com/eu\nblog.site.com')).toEqual([
      'site.com/eu',
      'blog.site.com',
    ]);
  });
  it('explains what is wrong', async () => {
    const form = profileFormOf(await services.user.me());
    expect(readProfile(form).errors).toEqual({});
    const wrong = readProfile({ ...form, name: ' G ', sports: [], links: 'javascript:alert(1)' });
    expect(wrong.changes).toBeNull();
    expect(Object.keys(wrong.errors).sort()).toEqual(['links', 'name', 'sports']);
    expect(readProfile({ ...form, links: 'a.com b.com c.com d.com' }).errors.links).toContain('3');
  });
  it('saves everything, and a reset brings the demo back', async () => {
    const form = profileFormOf(await services.user.me());
    const { changes } = readProfile({
      ...form,
      name: ' Gabriel  Lima ',
      links: 'site.com',
      photo: 'photo:run-02',
      visibility: { ...form.visibility, records: 'private' },
    });
    await services.user.update(changes!);
    const me = await services.user.me();
    expect(me).toMatchObject({ name: 'Gabriel Lima', links: ['site.com'], photo: 'photo:run-02' });
    expect(visibilityOf(me, 'records')).toBe('private');
    await services.restoreDemo();
    expect((await services.user.me()).photo).toBe('photo:avatar-3');
  });
});

describe('recommendations', () => {
  const texts = async (id: string) =>
    (await services.user.byId(id)).recommendations.map(({ text }) => text);
  it('a connection can write, change and take back one', async () => {
    const before = await texts('u_andre');
    await services.user.recommend('u_andre', ' Puxa o ritmo. ');
    expect(await texts('u_andre')).toEqual(['Puxa o ritmo.', ...before]);
    await services.user.recommend('u_andre', 'Puxa muito o ritmo.');
    expect(await texts('u_andre')).toEqual(['Puxa muito o ritmo.', ...before]);
    await services.user.recommend('u_andre', '');
    expect(await texts('u_andre')).toEqual(before);
  });
  it('nobody recommends a person they do not know', async () => {
    await expect(services.user.recommend(DEMO_IDS.lucas, 'Oi')).rejects.toMatchObject({
      code: 'not_allowed',
    });
  });
});

describe('insights', () => {
  it.each(PERIODS)('%s: the bars add up to the total', async (period) => {
    const { bars, totals, previous, heat } = await services.insights.summary(period);
    expect(bars).toHaveLength({ week: 7, month: 4, year: 12 }[period]);
    expect(Math.abs(sum(bars.map(({ value }) => value)) - totals.hours)).toBeLessThan(0.01);
    expect(previous === null).toBe(period === 'year');
    expect(heat.length).toBeGreaterThan(77);
    expect(heat.length).toBeLessThanOrEqual(84);
  });
  it('the week matches the Pulse', async () => {
    const { totals, previous } = await services.insights.summary('week');
    const pulse = await services.news.pulse();
    expect(totals.steps).toBe(pulse.week.steps);
    expect(previous!.steps).toBe(pulse.previousWeek.steps);
  });
  it('the year matches the profile', async () => {
    const me = await services.user.me();
    const { totals } = await services.insights.summary('year');
    expect(totals).toEqual({
      hours: me.stats.hours,
      steps: me.stats.steps,
      workouts: me.stats.workouts,
    });
  });
  it('a year with fewer hours than the known workouts shows the workouts', () => {
    const now = new Date();
    const stats = { workouts: 0, km: 0, steps: 0, hours: 0, races: 0 };
    const hours = yearHours({ id: 'u_x', stats }, [activity({})], now);
    expect(sum(hours)).toBeCloseTo(1);
    expect(hours[11]).toBeCloseTo(1);
  });
  it('finds the usual hour, the earliest in a tie', () => {
    const when = (hour: number) => {
      const date = subDays(new Date(), 1);
      date.setHours(hour, 10, 0, 0);
      return activity({ startedAt: date.toISOString() });
    };
    expect(bestHour([when(18), when(6), when(6)])).toEqual({ hour: 6, share: 2 / 3 });
    expect(bestHour([when(18), when(7)])?.hour).toBe(7);
    expect(bestHour([])).toBeNull();
  });
  it('sorts the sports by time', () => {
    const list = [activity({}), activity({ sport: 'swim', durationSec: 7200 }), activity({})];
    expect(sportHours([...list, activity({ sport: 'swim' })])).toEqual([
      { sport: 'swim', hours: 3 },
      { sport: 'run', hours: 2 },
    ]);
  });
  it('trends and comparisons are only for Pro', async () => {
    await expect(services.insights.advanced()).rejects.toMatchObject({ code: 'not_allowed' });
    await services.pro.setPro(true);
    const { load, recovery, sleep, peers } = await services.insights.advanced();
    expect([load.length, recovery.length, sleep.length]).toEqual([12, 12, 12]);
    expect(peers!.count).toBeGreaterThanOrEqual(3);
    expect(peers!.position).toBeLessThanOrEqual(peers!.count + 1);
    await services.health.disconnect('whoop');
    expect((await services.insights.advanced()).recovery).toEqual([]);
  });
  it('compares nobody when too few people are alike', () => {
    const [me, ...others] = getSeed().users;
    expect(comparePeers(me, others.slice(0, 1))).toBeNull();
  });
});

describe('moments of the subscription', () => {
  const due = services.pro.claimDuePaywall;
  it('nothing is due before the person does something', async () => {
    expect(await due(['goal_race', 'first_recovery', 'challenge_done'])).toBeNull();
  });
  it('a race as the goal, once', async () => {
    await services.user.update({ goal: { kind: 'consistency' } });
    expect(await due(['goal_race'])).toBeNull();
    await services.user.update({ goal: { kind: 'race', eventId: DEMO_IDS.goalEvent } });
    expect(await due(['first_recovery', 'goal_race'])).toBe('goal_race');
    expect(await due(['goal_race'])).toBeNull();
  });
  it('never for Pro', async () => {
    await services.user.update({ goal: { kind: 'race', eventId: DEMO_IDS.goalEvent } });
    await services.pro.setPro(true);
    expect(await due(['goal_race'])).toBeNull();
  });
});

it('a device says when it last sent data', async () => {
  const sync = async () => (await services.health.devices()).find(({ id }) => id === 'whoop')!;
  expect((await sync()).lastSync).not.toBeNull();
  await services.health.disconnect('whoop');
  expect((await sync()).lastSync).toBeNull();
});
