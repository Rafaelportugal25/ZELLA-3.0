import { joinSpans, newWorkouts, phoneDays, type PhoneWorkout } from '@/lib/health/days';

import { localDay, ouraDays, whoopDays } from '../../supabase/functions/_shared/makers';

const at = (text: string) => new Date(text);

describe('the days of a phone', () => {
  it('a night belongs to the day the person wakes up, counted once', () => {
    const [day, ...others] = phoneDays({
      asleep: [
        { from: at('2026-12-20T22:30'), to: at('2026-12-21T02:30') },
        // The same night, written by another watch.
        { from: at('2026-12-20T23:00'), to: at('2026-12-21T02:00') },
        { from: at('2026-12-21T03:00'), to: at('2026-12-21T06:30') },
      ],
      hrv: [
        { at: at('2026-12-21T01:00'), value: 60 },
        { at: at('2026-12-21T04:00'), value: 70 },
        // Awake: it does not enter while there is a night.
        { at: at('2026-12-21T12:00'), value: 200 },
      ],
      restingHr: [{ at: at('2026-12-21T23:00'), value: 51.6 }],
    });
    expect(day).toEqual({ day: '2026-12-21', sleepHours: 7.5, hrv: 65, restingHr: 52 });
    expect(others).toEqual([]);
  });
  it('what was not measured, or makes no sense, is missing', () => {
    expect(phoneDays({ asleep: [], hrv: [], restingHr: [] })).toEqual([]);
    const days = phoneDays({
      asleep: [],
      hrv: [{ at: at('2026-12-21T09:00'), value: 9000 }],
      restingHr: [{ at: at('2026-12-21T09:00'), value: 50 }],
    });
    expect(days).toEqual([
      { day: '2026-12-21', sleepHours: undefined, hrv: undefined, restingHr: 50 },
    ]);
  });
  it('joins what touches, and ignores what ends before it begins', () => {
    const spans = joinSpans([
      { from: at('2026-12-21T03:00'), to: at('2026-12-21T04:00') },
      { from: at('2026-12-21T01:00'), to: at('2026-12-21T03:00') },
      { from: at('2026-12-21T06:00'), to: at('2026-12-21T05:00') },
    ]);
    expect(spans).toEqual([{ from: at('2026-12-21T01:00'), to: at('2026-12-21T04:00') }]);
  });
});

describe('the workouts of a phone', () => {
  const workout = (from: string, to: string, more = {}): PhoneWorkout => ({
    sport: 'run',
    from: at(from),
    to: at(to),
    durationSec: 1800,
    ...more,
  });
  it('the same one from two apps is one, and the one that knows more stays', () => {
    const found = newWorkouts(
      [
        workout('2026-12-21T07:00', '2026-12-21T07:30'),
        workout('2026-12-21T07:01', '2026-12-21T07:31', { distanceKm: 5, avgHr: 150 }),
        workout('2026-12-22T07:00', '2026-12-22T07:30'),
      ],
      [],
    );
    expect(found.map(({ distanceKm }) => distanceKm)).toEqual([undefined, 5]);
  });
  it('what is already on the profile does not come again', () => {
    const known = [{ from: at('2026-12-21T07:10'), to: at('2026-12-21T07:40') }];
    expect(newWorkouts([workout('2026-12-21T07:00', '2026-12-21T07:30')], known)).toEqual([]);
  });
});

describe('the days of a maker', () => {
  it('Whoop: the wall clock of who woke up, and only what was scored', () => {
    expect(localDay('2026-12-21T02:30:00Z', '-03:00')).toBe('2026-12-20');
    expect(localDay('2026-12-21T23:30:00Z', '+05:30')).toBe('2026-12-22');
    expect(localDay('2026-12-21T02:30:00Z', 'Z')).toBe('2026-12-21');
    const sleep = {
      id: 'a',
      end: '2026-12-21T10:00:00Z',
      timezone_offset: '-03:00',
      nap: false,
      score_state: 'SCORED',
      score: {
        sleep_performance_percentage: 90.6,
        stage_summary: {
          total_light_sleep_time_milli: 14_400_000,
          total_rem_sleep_time_milli: 7_200_000,
        },
      },
    };
    const recovery = {
      cycle_id: 7,
      sleep_id: 'a',
      score_state: 'SCORED',
      score: { recovery_score: 58, resting_heart_rate: 47, hrv_rmssd_milli: 81.6 },
    };
    const cycle = { id: 7, score_state: 'SCORED', score: { strain: 10.26 } };
    expect(
      whoopDays({
        sleeps: [sleep, { ...sleep, id: 'b', nap: true }],
        recoveries: [recovery, { ...recovery, sleep_id: 'gone' }],
        cycles: [cycle],
      }),
    ).toEqual([
      {
        day: '2026-12-21',
        sleepHours: 6,
        sleepQuality: 91,
        recovery: 58,
        restingHr: 47,
        hrv: 82,
        strain: 10.3,
      },
    ]);
    const pending = { ...recovery, score_state: 'PENDING_SCORE', score: undefined };
    const [day] = whoopDays({ sleeps: [sleep], recoveries: [pending], cycles: [] });
    expect(day.recovery).toBeUndefined();
    expect(day.sleepHours).toBe(6);
  });
  it('Oura: the long sleep is the night, and readiness is the recovery', () => {
    const night = {
      day: '2026-12-21',
      type: 'long_sleep',
      average_hrv: 44,
      lowest_heart_rate: 52,
      total_sleep_duration: 25_200,
    };
    expect(
      ouraDays({
        sleeps: [{ ...night, type: 'rest', total_sleep_duration: 1200 }, night],
        readiness: [{ day: '2026-12-21', score: 71 }],
        scores: [
          { day: '2026-12-21', score: 80 },
          { day: '2026-12-22', score: null },
        ],
      }),
    ).toEqual([
      { day: '2026-12-21', sleepHours: 7, hrv: 44, restingHr: 52, recovery: 71, sleepQuality: 80 },
    ]);
  });
});
