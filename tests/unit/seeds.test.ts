import { differenceInCalendarDays, getDay } from 'date-fns';
import { z } from 'zod';

import { DEMO_IDS } from '@/config/routes';
import { buildSeed } from '@/data';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { buildSplits, paceSecPerKm } from '@/lib/activity';
import { openLot } from '@/lib/events';
import { rankCommunities, streakDays, tierFor } from '@/lib/scoring';
import * as models from '@/types/models';

// Month and year ends, leap day, just after midnight, just before it, and every weekday.
const DATES = [
  '2026-10-18T09:00:00',
  '2026-12-31T23:58:00',
  '2027-01-01T00:02:00',
  '2028-02-29T12:00:00',
  '2026-11-30T05:30:00',
  '2026-12-26T14:00:00',
  '2026-12-23T19:01:00',
  '2026-12-24T18:30:00',
  '2026-12-25T07:00:00',
].map((d) => new Date(d));

it('gives the same data every time', () => {
  expect(buildSeed(DATES[0])).toEqual(buildSeed(DATES[0]));
});

it('keeps people, communities and workout numbers stable from one day to the next', () => {
  const [a, b] = [buildSeed(DATES[0]), buildSeed(DATES[3])];
  const numbers = (seed: typeof a) =>
    seed.activities
      .map(({ id, durationSec, distanceKm }) => ({ id, durationSec, distanceKm }))
      .sort((x, y) => x.id.localeCompare(y.id));
  expect(numbers(a)).toEqual(numbers(b));
  expect(a.communities).toEqual(b.communities);
  expect(a.users.map((u) => u.connectionIds)).toEqual(b.users.map((u) => u.connectionIds));
});

describe.each(DATES)('seed on %s', (now) => {
  const seed = buildSeed(now);
  const user = (id: string) => seed.users.find((u) => u.id === id)!;
  const me = user(DEMO_IDS.gabriel);
  const ids = {
    user: new Set(seed.users.map((u) => u.id)),
    activity: new Set(seed.activities.map((a) => a.id)),
    event: new Set(seed.events.map((e) => e.id)),
    community: new Set(seed.communities.map((c) => c.id)),
    news: new Set(seed.news.map((n) => n.id)),
    post: new Set(seed.posts.map((p) => p.id)),
  };

  it('matches the models', () => {
    z.array(models.User).parse(seed.users);
    z.array(models.Activity).parse(seed.activities);
    z.array(models.Post).parse(seed.posts);
    z.array(models.Comment).parse(seed.comments);
    z.array(models.Story).parse(seed.stories);
    z.array(models.SportEvent).parse(seed.events);
    z.array(models.Community).parse(seed.communities);
    z.array(models.Challenge).parse(seed.challenges);
    z.array(models.News).parse(seed.news);
    z.array(models.HealthDay).parse(seed.health);
    z.array(models.Thread).parse(seed.threads);
    z.array(models.Message).parse(seed.messages);
    z.array(models.Notification).parse(seed.notifications);
    z.array(models.XpEntry).parse(seed.xpHistory);
  });

  it('has the expected volume', () => {
    expect(seed.users).toHaveLength(40);
    expect(seed.activities.length).toBeGreaterThanOrEqual(260);
    expect(seed.activities.length).toBeLessThanOrEqual(340);
    expect(seed.posts.length).toBeGreaterThanOrEqual(110);
    expect(new Set(seed.posts.map((p) => p.type)).size).toBe(7);
    expect(seed.events).toHaveLength(30);
    expect(seed.communities).toHaveLength(14);
    expect(seed.news).toHaveLength(25);
    expect(seed.health).toHaveLength(90);
    expect(seed.threads).toHaveLength(8);
    expect(seed.notifications).toHaveLength(20);
  });

  it('has unique ids and no broken reference', () => {
    const lists = [
      seed.users,
      seed.activities,
      seed.posts,
      seed.comments,
      seed.events,
      seed.communities,
      seed.challenges,
      seed.news,
      seed.threads,
      seed.messages,
      seed.notifications,
    ];
    for (const list of lists) expect(new Set(list.map((x) => x.id)).size).toBe(list.length);

    const refs: [string, Set<string>][] = [
      ...seed.users.flatMap((u) =>
        [...u.connectionIds, ...u.recommendations.map((r) => r.authorId)].map(
          (x): [string, Set<string>] => [x, ids.user],
        ),
      ),
      ...seed.activities.map((a): [string, Set<string>] => [a.userId, ids.user]),
      ...seed.comments.flatMap((c): [string, Set<string>][] => [
        [c.authorId, ids.user],
        [c.postId, ids.post],
      ]),
      ...seed.stories.map((s): [string, Set<string>] => [s.userId, ids.user]),
      ...seed.events.flatMap((e): [string, Set<string>][] => [
        [e.communityId, ids.community],
        ...e.goingIds.map((x): [string, Set<string>] => [x, ids.user]),
      ]),
      ...seed.communities.flatMap((c) =>
        c.memberIds.map((x): [string, Set<string>] => [x, ids.user]),
      ),
      ...seed.challenges.map((c): [string, Set<string>] => [c.communityId, ids.community]),
      ...seed.messages.map((m): [string, Set<string>] => [m.authorId, ids.user]),
    ];
    for (const post of seed.posts) {
      refs.push([post.authorId, ids.user]);
      if (post.type === 'workout') refs.push([post.activityId, ids.activity]);
      if (post.type === 'checkin') refs.push([post.eventId, ids.event]);
      if (post.type === 'news') refs.push([post.newsId, ids.news]);
      if (post.type === 'community') refs.push([post.communityId, ids.community]);
    }
    expect(refs.filter(([id, set]) => !set.has(id))).toEqual([]);
  });

  it('never dates the past in the future', () => {
    const past = [
      ...seed.activities.map((a) =>
        new Date(new Date(a.startedAt).getTime() + a.durationSec * 1000).toISOString(),
      ),
      ...[
        ...seed.posts,
        ...seed.comments,
        ...seed.messages,
        ...seed.notifications,
        ...seed.xpHistory,
      ].map((x) => x.createdAt),
      ...seed.news.map((n) => n.publishedAt),
      ...seed.stories.flatMap((s) => s.frames.map((f) => f.createdAt)),
      ...seed.users.flatMap((u) =>
        [...u.records, ...u.resume.map((r) => ({ date: r.start }))].map((r) => r.date),
      ),
    ];
    expect(past.filter((date) => date > now.toISOString())).toEqual([]);
    expect(
      seed.events.filter((e) => differenceInCalendarDays(new Date(e.startsAt), now) < 0),
    ).toEqual([]);
    expect(
      seed.events.filter((e) => differenceInCalendarDays(new Date(e.startsAt), now) > 92),
    ).toEqual([]);
  });

  it('has metrics that agree: pace x distance = time, splits add up, heart rate makes sense', () => {
    for (const activity of seed.activities) {
      const pace = paceSecPerKm(activity);
      if (activity.distanceKm && pace) {
        // The pace on screen is rounded to the second.
        const error = Math.abs(Math.round(pace) * activity.distanceKm - activity.durationSec);
        expect(error).toBeLessThanOrEqual(activity.distanceKm / 2 + 0.01);
        const splits = buildSplits(activity);
        expect(splits.reduce((sum, s) => sum + s.durationSec, 0)).toBe(activity.durationSec);
        expect(splits.reduce((sum, s) => sum + s.length, 0)).toBeCloseTo(activity.distanceKm, 5);
      }
      if (activity.avgHr) expect(activity.maxHr).toBeGreaterThan(activity.avgHr);
      if (activity.sport === 'run') {
        expect(pace).toBeGreaterThan(200);
        expect(pace).toBeLessThan(500);
        const record = user(activity.userId).records.find((r) => r.label === '10 km');
        if (record && !activity.recordLabel) expect(pace).toBeGreaterThan(record.value / 10);
      }
      if (activity.sport === 'cycling') {
        const speed = activity.distanceKm! / (activity.durationSec / 3600);
        expect(speed).toBeGreaterThan(18);
        expect(speed).toBeLessThan(42);
      }
    }
  });

  it('keeps places, connections and records consistent', () => {
    for (const u of seed.users) {
      expect(cities[u.city].neighborhoods).toContain(u.neighborhood);
      expect(u.sports.every((s) => sports[s])).toBe(true);
      expect(u.connectionIds).not.toContain(u.id);
      for (const other of u.connectionIds) expect(user(other).connectionIds).toContain(u.id);
      const times = ['5 km', '10 km', '21 km', '42 km']
        .map((l) => u.records.find((r) => r.label === l)?.value)
        .filter((v) => v !== undefined);
      expect([...times].sort((a, b) => a - b)).toEqual(times);
    }
    const saturday = seed.events.find((e) => e.id === 'e_treinao_pinheiros')!;
    expect(getDay(new Date(saturday.startsAt))).toBe(6);
  });

  // APP.md, 7.2
  describe('demo contract', () => {
    it('Gabriel: free, Hyrox, intermediate, Barra, silver close to gold', () => {
      expect(me).toMatchObject({
        isPro: false,
        level: 'intermediate',
        city: 'rj',
        neighborhood: 'Barra da Tijuca',
        connectionsCount: 214,
      });
      expect(me.sports[0]).toBe('hyrox');
      const tier = tierFor(me.xp);
      expect([tier.tier, tier.next]).toEqual(['silver', 'gold']);
      expect(tier.progress).toBeGreaterThan(0.8);
    });

    it('Whoop connected, 90 days, recovery 87% and a dip after the last race', () => {
      expect(seed.connectedDevices).toEqual(['whoop']);
      const today = seed.health[89];
      expect(differenceInCalendarDays(now, new Date(today.date))).toBe(0);
      expect(today.recovery).toBe(87);
      const average = (from: number, to: number) => {
        const days = seed.health.slice(from, to);
        return days.reduce((sum, d) => sum + (d.recovery ?? 0), 0) / days.length;
      };
      expect(average(60, 64)).toBeLessThan(average(45, 59) - 20);
      expect(average(75, 90)).toBeGreaterThan(average(60, 64) + 20);
    });

    it('12-day streak', () => {
      expect(
        streakDays(
          seed.activities.filter((a) => a.userId === me.id),
          now,
        ),
      ).toBe(12);
    });

    it('goal race in 23 days with six connections, without Juliana', () => {
      const goal = seed.events.find((e) => e.id === DEMO_IDS.goalEvent)!;
      expect(differenceInCalendarDays(new Date(goal.startsAt), now)).toBe(23);
      expect(goal.goingIds.filter((id) => me.connectionIds.includes(id))).toHaveLength(6);
      expect(goal.goingIds).toContain(me.id);
      expect(goal.goingIds).not.toContain(DEMO_IDS.juliana);
    });

    it('one event today, at 18:00, with Gabriel in', () => {
      const today = seed.events.filter(
        (e) => differenceInCalendarDays(new Date(e.startsAt), now) === 0,
      );
      expect(today.map((e) => e.id)).toEqual([DEMO_IDS.todayEvent]);
      expect(new Date(today[0].startsAt).getHours()).toBe(18);
      expect(today[0].goingIds).toContain(me.id);
    });

    it('founder of the club that is 2nd in Rio, member of two more', () => {
      const mine = seed.communities.filter((c) => c.memberIds.includes(me.id));
      expect(mine).toHaveLength(3);
      expect(mine.filter((c) => c.founderId === me.id).map((c) => c.id)).toEqual([
        DEMO_IDS.rioHibrido,
      ]);
      const rio = rankCommunities(seed.communities.filter((c) => c.city === 'rj'));
      const club = rio.find((r) => r.community.id === DEMO_IDS.rioHibrido)!;
      expect([club.position, club.change]).toEqual([2, 1]);
      for (const city of ['rj', 'sp']) {
        const previous = seed.communities
          .filter((c) => c.city === city)
          .map((c) => c.previousPosition)
          .sort();
        expect(previous).toEqual([1, 2, 3, 4, 5, 6, 7]);
      }
    });

    it('challenge named after the current month, 78% done', () => {
      const challenge = seed.challenges.find((c) => c.id === DEMO_IDS.challenge)!;
      expect(challenge.title).toBe(
        `100 km em ${now.toLocaleDateString('pt-BR', { month: 'long' })}`,
      );
      expect(challenge.progress.find((p) => p.userId === me.id)!.value / challenge.goal).toBe(0.78);
    });

    it('the news and the notification name the lot on sale', () => {
      const lot = openLot(seed.events.find(({ id }) => id === DEMO_IDS.goalEvent)!);
      expect(lot.name).toBe('Lote 2');
      expect(seed.notifications.some(({ text }) => text.startsWith('O lote 2 do'))).toBe(true);
    });

    it('Lucas pending, 3 unread messages, 5 notifications, 6 unseen stories from connections', () => {
      expect(seed.pendingRequestIds).toEqual([DEMO_IDS.lucas]);
      expect(me.connectionIds).not.toContain(DEMO_IDS.lucas);
      expect(seed.threads.reduce((sum, t) => sum + t.unread, 0)).toBe(3);
      expect(seed.threads.find((t) => t.id === DEMO_IDS.thread)!.unread).toBe(1);
      expect(seed.notifications.filter((n) => !n.read)).toHaveLength(5);
      const unseen = seed.stories.filter((s) => !s.seen);
      expect(unseen).toHaveLength(6);
      expect(unseen.every((s) => me.connectionIds.includes(s.userId))).toBe(true);
    });
  });
});
