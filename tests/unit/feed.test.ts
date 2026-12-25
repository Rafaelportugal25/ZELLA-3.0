import { buildSeed } from '@/data';
import { DEMO_IDS } from '@/config/routes';
import { buildHeartRate, heartRateZones } from '@/lib/activity';
import { greetingFor, recoveryBand, weekMinutes } from '@/lib/day';
import { activityMetrics } from '@/lib/metrics';
import { services } from '@/services';
import { network } from '@/services/mock/network';
import type { Activity } from '@/types/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const activities = buildSeed(new Date('2026-10-18T09:00:00')).activities;
const record = activities.find((a) => a.id === DEMO_IDS.activity)!;
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, failing: false });
  await services.restoreDemo();
});

it('formats the metrics of each sport', () => {
  const values = (activity: Activity) =>
    activityMetrics(activity).map(({ value, unit }) => [value, unit].filter(Boolean).join(' '));
  expect(values(record)).toEqual(['10,0 km', '4:14 /km', '42:18', '34 m', '171 bpm']);
  const swim: Activity = {
    ...record,
    sport: 'swim',
    distanceKm: 2,
    durationSec: 2400,
    elevationM: undefined,
  };
  expect(values(swim)).toEqual(expect.arrayContaining(['2.000 m', '2:00 /100 m']));
  for (const activity of activities) {
    expect(activityMetrics(activity).length).toBeGreaterThanOrEqual(2);
    for (const { value } of activityMetrics(activity)) expect(value).not.toMatch(/NaN|undefined/);
  }
});

it('heart rate matches the average and the maximum, and the zones add up to the workout', () => {
  for (const activity of activities) {
    const series = buildHeartRate(activity);
    expect(mean(series)).toBeCloseTo(activity.avgHr!, 3);
    expect(Math.max(...series)).toBeCloseTo(activity.maxHr!, 3);
    expect(Math.min(...series)).toBeGreaterThan(50);
    const zones = heartRateZones(series, activity.durationSec, 32);
    expect(zones.reduce((a, b) => a + b, 0)).toBe(activity.durationSec);
    expect(Math.min(...zones)).toBeGreaterThanOrEqual(0);
  }
  expect(buildHeartRate({ ...record, avgHr: undefined })).toEqual([]);
});

it('knows the time of the day, the recovery band and the week', () => {
  const greet = (hour: number) => greetingFor(new Date(2026, 9, 18, hour));
  expect([4, 5, 11, 12, 17, 18, 23].map(greet)).toEqual([
    'evening',
    'morning',
    'morning',
    'afternoon',
    'afternoon',
    'evening',
    'evening',
  ]);
  expect([100, 67, 66, 34, 33, 0].map(recoveryBand)).toEqual([
    'good',
    'good',
    'warn',
    'warn',
    'bad',
    'bad',
  ]);
  const on = (day: number, minutes: number): Activity => ({
    ...record,
    startedAt: new Date(2026, 9, day, 7).toISOString(),
    durationSec: minutes * 60,
  });
  // October 18, 2026 is a Sunday: the last day of the week, not the first.
  expect(
    weekMinutes([on(11, 90), on(12, 30), on(18, 20), on(18, 25)], new Date(2026, 9, 18, 20)),
  ).toEqual({ minutes: [30, 0, 0, 0, 0, 0, 45], today: 6 });
});

it('keeps the chosen reaction with the kudos, and drops both together', async () => {
  const { id, kudosCount } = await services.feed.byId(DEMO_IDS.post);
  await services.feed.setKudos(id, true, '🔥');
  expect(await services.feed.byId(id)).toMatchObject({
    reaction: '🔥',
    hasKudos: true,
    kudosCount: kudosCount + 1,
  });
  await services.feed.setKudos(id, true, '💪');
  expect(await services.feed.byId(id)).toMatchObject({
    reaction: '💪',
    kudosCount: kudosCount + 1,
  });
  await services.feed.setKudos(id, false);
  expect((await services.feed.byId(id)).reaction).toBeUndefined();
});

it('muting takes a person out of the feed and the stories, not out of the app', async () => {
  const everything = async () => {
    const authors: string[] = [];
    for (let cursor: string | null | undefined; cursor !== null;) {
      const page = await services.feed.list('forYou', cursor);
      authors.push(...page.items.map((p) => p.authorId));
      cursor = page.nextCursor;
    }
    return [...authors, ...(await services.feed.stories()).map((s) => s.userId)];
  };
  expect(await everything()).toContain(DEMO_IDS.juliana);
  await services.feed.mute(DEMO_IDS.juliana, true);
  expect(await everything()).not.toContain(DEMO_IDS.juliana);
  expect((await services.feed.byAuthor(DEMO_IDS.juliana)).length).toBeGreaterThan(0);
});

it('a workout comes with its author, post, kudos and my previous one of the same sport', async () => {
  const view = await services.activity.byId(DEMO_IDS.activity);
  expect(view.author.id).toBe(DEMO_IDS.gabriel);
  expect(view.post?.id).toBe(DEMO_IDS.post);
  expect(view.kudosFrom.length).toBeGreaterThan(0);
  expect(view.kudosFrom.length).toBeLessThanOrEqual(view.post!.kudosCount);
  expect(view.previous?.sport).toBe('run');
  expect(view.previous!.startedAt < view.startedAt).toBe(true);
});

it('pulse uses real totals of the week and sorts events by how full they are', async () => {
  const { quotes, sellingOut, week, news, trends } = await services.news.pulse();
  const from = Date.now() - 6 * 86_400_000;
  const mine = (await services.activity.byUser('me')).filter(
    (a) => new Date(a.startedAt).setHours(0, 0, 0, 0) >= new Date(from).setHours(0, 0, 0, 0),
  );
  expect(week.workouts).toBe(mine.length);
  expect(week.km).toBeCloseTo(mine.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0));
  const fill = sellingOut.map((e) => e.goingCount / e.capacity);
  expect(fill).toEqual([...fill].sort((a, b) => b - a));
  expect(fill[0]).toBeLessThanOrEqual(1);
  expect(quotes.length).toBeGreaterThanOrEqual(5);
  expect(trends.length).toBeGreaterThan(0);
  expect(news).toHaveLength(25);
});
