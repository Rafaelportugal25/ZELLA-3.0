import { addPoint, emptyTrack, type Reading, type Track } from '@/lib/track';
import { live, useLive } from '@/store/live';

/** About 11 m north for each step. */
const at = (step: number, more: Partial<Reading> = {}): Reading => ({
  lat: -22.98 + step * 0.0001,
  lng: -43.2,
  accuracyM: 5,
  sec: step * 4,
  ...more,
});
const follow = (readings: Reading[], from: Track = emptyTrack) =>
  readings.reduce((track, reading) => addPoint(track, reading, 'run'), from);
const steps = (count: number, more: (i: number) => Partial<Reading> = () => ({})) =>
  Array.from({ length: count }, (_, i) => at(i, more(i)));

describe('what the GPS saw', () => {
  it('adds up the way', () => {
    expect(follow(steps(91)).distanceKm).toBeCloseTo(1, 1);
  });
  it('a bad reading, a jump and standing still do not count', () => {
    const good = follow(steps(10));
    expect(follow([at(200, { sec: 40, accuracyM: 80 })], good)).toEqual(good);
    expect(follow([at(200, { sec: 40 })], good).distanceKm).toBe(good.distanceKm);
    expect(follow([at(9.1, { sec: 60 })], good)).toEqual(good);
  });
  it('with the app closed for a while, what is missing is not a straight line', () => {
    const before = follow(steps(10));
    const after = follow([at(60, { sec: 36 + 300 }), at(61, { sec: 36 + 304 })], before);
    expect(after.distanceKm).toBeCloseTo(before.distanceKm + 0.011, 2);
  });
  it('a hill counts, the shaking of the altitude does not', () => {
    const flat = follow(steps(400, (i) => ({ altitudeM: 10 + (i % 2 ? 3 : -3) })));
    expect(flat.climb?.gainM).toBe(0);
    const hill = follow(steps(400, (i) => ({ altitudeM: i < 200 ? i / 2 : 100 - (i - 200) / 2 })));
    expect(hill.climb?.gainM).toBeGreaterThan(85);
    expect(hill.climb?.gainM).toBeLessThan(105);
  });
  it('without a good altitude there is no climb', () => {
    expect(follow(steps(20)).climb).toBeUndefined();
    const poor = follow(steps(20, (i) => ({ altitudeM: i * 9, altitudeErrorM: 60 })));
    expect(poor.climb).toBeUndefined();
  });
});

describe('readings that arrive late, with the screen off', () => {
  const START = 1_800_000_000_000;
  const moved = (sec: number, step: number) => live.moved({ ...at(step), at: START + sec * 1000 });
  const session = () => useLive.getState().session!;
  beforeEach(() => {
    jest.useFakeTimers({ now: START });
    live.start('run');
  });
  afterEach(() => {
    live.discard();
    jest.useRealTimers();
  });

  it('each point has the second it was made, not the one it arrived', () => {
    jest.setSystemTime(START + 60_000);
    [4, 8, 12].forEach((sec, i) => moved(sec, i));
    expect(session().track?.points.map(([, , sec]) => sec)).toEqual([4, 8, 12]);
    expect(session().seenAt).toBe(START + 12_000);
  });
  it('the last place before the start does not count', () => {
    moved(-30, 0);
    expect(session().track).toBeUndefined();
  });
  it('what was walked in a pause does not count', () => {
    [0, 4, 8].forEach((sec, i) => moved(sec, i));
    const before = session().track!.distanceKm;
    jest.setSystemTime(START + 10_000);
    live.pause();
    expect(live.isRunning()).toBe(false);
    moved(20, 5);
    jest.setSystemTime(START + 60_000);
    live.resume();
    moved(30, 20);
    moved(62, 40);
    expect(session().track!.distanceKm).toBe(before);
    moved(66, 41);
    expect(session().track!.distanceKm).toBeCloseTo(before + 0.011, 3);
    expect(session().track!.points.at(-1)?.[2]).toBe(16);
  });
});
