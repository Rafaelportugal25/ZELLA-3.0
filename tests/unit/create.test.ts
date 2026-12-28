import AsyncStorage from '@react-native-async-storage/async-storage';
import { differenceInCalendarDays, subHours } from 'date-fns';

import { DEMO_IDS } from '@/config/routes';
import { sportList } from '@/data/sports';
import { liveStats } from '@/lib/live';
import {
  changeSport,
  cleanField,
  clearBase,
  emptyForm,
  fieldsOf,
  fillForm,
  readForm,
} from '@/lib/workout-form';
import { services } from '@/services';
import { network } from '@/services/mock/network';
import { elapsedMs, live, useLive } from '@/store/live';
import { useSocial } from '@/store/social';
import { Activity, type NewActivity } from '@/types/models';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const NOON = new Date(2026, 10, 18, 12);
const read = (changes: Partial<ReturnType<typeof emptyForm>>, now = NOON) =>
  readForm({ ...emptyForm('run'), ...changes }, 'Leblon', now);
const hour = { h: '1', m: '', s: '' };

beforeEach(async () => {
  Object.assign(network, { minMs: 0, maxMs: 0, failing: false });
  await services.restoreDemo();
});

describe('what a workout tells by itself', () => {
  it('goes only to the connections and without the neighborhood, until the person says so', () => {
    const typed = { duration: { h: '0', m: '30', s: '0' } };
    expect(emptyForm('run').visibility).toBe('connections');
    expect(read(typed).activity).toMatchObject({ visibility: 'connections', neighborhood: '' });
    expect(read({ ...typed, showPlace: true }).activity?.neighborhood).toBe('Leblon');
  });
});

describe('workout form', () => {
  it('asks only for the numbers of the sport, never for the ones it can work out', () => {
    expect(fieldsOf('run')).toEqual(expect.arrayContaining(['distance']));
    expect(fieldsOf('strength')).toEqual(expect.arrayContaining(['sets', 'volume']));
    for (const { id } of sportList) {
      expect(fieldsOf(id)).not.toEqual(expect.arrayContaining(['pace']));
    }
  });

  it('needs only the time, and names the workout by itself', () => {
    expect(read({}).errors.time).toBeTruthy();
    const { activity } = read({ duration: hour });
    expect(activity).toMatchObject({
      durationSec: 3600,
      title: 'Corrida de manhã',
      source: 'manual',
      neighborhood: '',
      startedAt: new Date(2026, 10, 18, 11).toISOString(),
    });
    expect(activity?.distanceKm).toBeUndefined();
  });

  it('reads Brazilian decimals, and metres in the pool', () => {
    expect(cleanField('distance', 'run', '10.5km')).toBe('10,5');
    expect(cleanField('distance', 'run', '1,2,345')).toBe('1,23');
    expect(cleanField('distance', 'swim', '1.500')).toBe('1500');
    expect(cleanField('sets', 'strength', '12a')).toBe('12');
    expect(read({ duration: hour, fields: { distance: '10,5' } }).activity?.distanceKm).toBe(10.5);
    const swim = read({ sport: 'swim', duration: hour, fields: { distance: '1500' } });
    expect(swim.activity?.distanceKm).toBe(1.5);
  });

  it('refuses what cannot be true', () => {
    expect(read({ duration: { h: '25', m: '', s: '' } }).errors.time).toBeTruthy();
    expect(read({ duration: hour, fields: { hr: '400' } }).errors.hr).toBeTruthy();
    expect(read({ duration: hour, fields: { distance: '90' } }).errors.distance).toBeTruthy();
    expect(read({ sport: 'cycling', duration: hour, fields: { distance: '40' } }).errors).toEqual(
      {},
    );
  });

  it('right after midnight, today is what just ended and the other days stay chosen', () => {
    const late = new Date(2026, 10, 18, 0, 20);
    const startOf = (daysAgo: number) =>
      new Date(read({ duration: hour, daysAgo }, late).activity!.startedAt);
    // The server refuses a workout that has not ended yet.
    expect(startOf(0)).toEqual(new Date(2026, 10, 17, 23, 20));
    expect(differenceInCalendarDays(late, startOf(1))).toBe(1);
    expect(differenceInCalendarDays(late, startOf(2))).toBe(2);
  });

  it('takes the day and the hour that the person says', () => {
    const { activity } = read({ duration: hour, start: '07:30' });
    expect(activity).toMatchObject({
      startedAt: new Date(2026, 10, 18, 7, 30).toISOString(),
      isExact: true,
    });
    const old = read({ duration: hour, date: '02/11/2026', start: '19:00' });
    expect(old.activity?.startedAt).toBe(new Date(2026, 10, 2, 19).toISOString());
    expect(read({ duration: hour, date: '02/11/2026' }).activity?.isExact).toBeUndefined();
    for (const wrong of [
      { start: '25:00' },
      { start: '7' },
      // It would end in the future.
      { start: '11:30' },
      { date: '' },
      { date: '19/11/2026' },
      { date: '18/11/2025' },
      { date: '31/02/2026' },
    ]) {
      const { errors, activity: none } = read({ duration: hour, ...wrong });
      expect(none).toBeNull();
      expect(errors['start' in wrong ? 'start' : 'date']).toBeTruthy();
    }
  });

  it('reads steps and calories, and refuses steps that nobody takes', () => {
    const typed = read({
      sport: 'tennis',
      duration: hour,
      fields: { steps: '6400', calories: '420' },
    });
    expect(typed.activity).toMatchObject({ steps: 6400, calories: 420 });
    expect(read({ duration: hour, fields: { steps: '18001' } }).errors.steps).toBeTruthy();
    expect(fieldsOf('swim')).not.toContain('steps');
    for (const { id } of sportList) expect(fieldsOf(id)).toContain('calories');
  });

  it('another sport keeps what the person wrote and sent', () => {
    const form = {
      ...emptyForm('swim'),
      title: 'Meu',
      photos: ['storage:media/a', 'photo:swim-01'],
      fields: { distance: '1500', hr: '140' },
    };
    const next = changeSport(form, 'run');
    expect(next).toMatchObject({ sport: 'run', title: 'Meu', photos: ['storage:media/a'] });
    expect(next.fields).toEqual({ hr: '140' });
    expect(changeSport({ ...form, sport: 'cycling' }, 'run').fields.distance).toBe('1500');
    expect(clearBase(form)).toMatchObject({ title: 'Meu', photos: form.photos, fields: {} });
  });

  it('keeps recorded data while it matches the screen, and what was typed before', async () => {
    const base = (await services.health.workouts())![0];
    const form = fillForm({ ...emptyForm(base.sport), title: 'Meu título' }, base);
    const { errors, activity } = readForm(form, 'Leblon');
    expect(errors).toEqual({});
    const quiet = { visibility: 'connections', neighborhood: '' };
    expect(activity).toEqual({ ...base, title: 'Meu título', ...quiet });
    // On any day, whatever the watch brings: Hyrox has a distance and no box for it.
    const hyrox = { ...base, sport: 'hyrox' as const, distanceKm: 8 };
    const read_ = readForm(fillForm(emptyForm('hyrox'), hyrox), 'Leblon').activity;
    expect(read_).toMatchObject({ distanceKm: 8, source: base.source });
    const edited = readForm({ ...form, duration: { h: '0', m: '59', s: '0' } }, 'Leblon');
    expect(edited.activity).toMatchObject({ source: 'manual', calories: undefined });
  });
});

describe('live workout', () => {
  it('distance only grows and agrees with the pace', () => {
    for (const { id } of sportList) {
      let last = -1;
      for (let sec = 0; sec <= 7200; sec += 7) {
        const { distanceKm = sec, hr } = liveStats(id, 'x', sec);
        expect(distanceKm).toBeGreaterThan(last);
        expect(hr).toBeGreaterThan(60);
        expect(hr).toBeLessThan(200);
        last = distanceKm;
      }
    }
    const { distanceKm, avgHr, maxHr } = liveStats('run', 'x', 3600);
    expect(distanceKm).toBeGreaterThan(10.5);
    expect(distanceKm).toBeLessThan(12);
    expect(maxHr).toBeGreaterThanOrEqual(avgHr);
  });

  it('counts with the app closed, and not while paused', () => {
    jest.useFakeTimers({ now: NOON });
    try {
      live.start('run', 'Longão');
      jest.setSystemTime(NOON.getTime() + 60_000);
      live.pause();
      live.pause();
      jest.setSystemTime(NOON.getTime() + 600_000);
      expect(elapsedMs(useLive.getState().session!, Date.now())).toBe(60_000);
      live.resume();
      jest.setSystemTime(NOON.getTime() + 630_000);
      live.resume();
      expect(elapsedMs(useLive.getState().session!, Date.now())).toBe(90_000);
      live.discard();
      expect(useLive.getState().session).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('watch', () => {
  it('offers finished workouts once, and nothing without a device', async () => {
    const before = (await services.health.workouts())!;
    expect(before.length).toBeGreaterThan(0);
    for (const workout of before) {
      const full: NewActivity = Activity.omit({ id: true, userId: true }).parse(workout);
      expect(new Date(full.startedAt).getTime()).toBeLessThan(Date.now());
    }
    await services.activity.create(before[0]);
    expect(await services.health.workouts()).toEqual(before.slice(1));
    await services.health.disconnect('whoop');
    expect(await services.health.workouts()).toBeNull();
  });
});

describe('posts and stories', () => {
  it('a post and an achievement open the feed', async () => {
    const photo = await services.feed.publish({
      type: 'photo',
      sport: 'run',
      images: ['photo:run-02'],
      text: 'Bora',
    });
    expect((await services.feed.list('forYou')).items[0]).toMatchObject({
      id: photo.id,
      isMine: true,
      images: ['photo:run-02'],
    });
    await services.feed.publish({ type: 'achievement', sport: 'hyrox', title: 'Primeira prova' });
    expect((await services.feed.list('following')).items[0]).toMatchObject({
      type: 'achievement',
      title: 'Primeira prova',
      kudosCount: 0,
    });
  });

  it('my story comes first, can be removed and leaves after 24 hours', async () => {
    const others = await services.feed.stories();
    expect(others.some((s) => s.isMine)).toBe(false);
    await services.feed.addStory({ sport: 'run', text: 'Oi', gradient: 'night' });
    await services.feed.addStory({ sport: 'run', text: 'Tchau', photo: 'photo:run-03' });
    const [mine, ...rest] = await services.feed.stories();
    expect(mine).toMatchObject({ userId: DEMO_IDS.gabriel, isMine: true, seen: false });
    expect(mine.frames.map((f) => f.text)).toEqual(['Oi', 'Tchau']);
    expect(rest).toEqual(others);

    await services.feed.markStorySeen(mine.userId);
    expect((await services.feed.stories())[0]).toMatchObject({ isMine: true, seen: true });
    await services.feed.removeStory(mine.frames[0].id);
    expect((await services.feed.stories())[0].frames).toHaveLength(1);

    const old = subHours(new Date(), 25).toISOString();
    useSocial.setState((s) => ({ stories: s.stories.map((f) => ({ ...f, createdAt: old })) }));
    expect((await services.feed.stories())[0].isMine).toBe(false);
  });

  it('is written to disk, and a reset clears the live workout too', async () => {
    live.start('run');
    await services.feed.addStory({ sport: 'run', text: 'Oi' });
    expect(await AsyncStorage.getItem('zella.social')).toContain('Oi');
    expect(await AsyncStorage.getItem('zella.live')).toContain('run');
    await services.restoreDemo();
    expect(useLive.getState().session).toBeNull();
    expect((await services.feed.stories())[0].isMine).toBe(false);
  });
});
