import {
  isHealthDataAvailable,
  queryCategorySamples,
  queryQuantitySamples,
  queryWorkoutSamples,
  requestAuthorization,
} from '@kingstinct/react-native-healthkit';

import type { SportId } from '@/types/models';

import { phoneDays, type PhoneStore } from './days';

const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
const HRV = 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN';
const RESTING = 'HKQuantityTypeIdentifierRestingHeartRate';
const HEART = 'HKQuantityTypeIdentifierHeartRate';
const DISTANCES = [
  'HKQuantityTypeIdentifierDistanceWalkingRunning',
  'HKQuantityTypeIdentifierDistanceCycling',
  'HKQuantityTypeIdentifierDistanceSwimming',
] as const;
const ENERGY = 'HKQuantityTypeIdentifierActiveEnergyBurned';
const WORKOUT = 'HKWorkoutTypeIdentifier';

/** Asleep, core, deep and REM. In bed and awake do not count as sleep. */
const ASLEEP = new Set<number>([1, 3, 4, 5]);

/** The numbers of HKWorkoutActivityType. What the app has no sport for stays out. */
const SPORTS: Record<number, SportId> = {
  11: 'crossfit',
  13: 'cycling',
  20: 'strength',
  37: 'run',
  41: 'soccer',
  46: 'swim',
  48: 'tennis',
  50: 'strength',
  57: 'yoga',
  63: 'crossfit',
  82: 'triathlon',
};

const ALL = 0;
const rounded = (value: number | undefined) => Math.round(value ?? 0) || undefined;

export const phoneStore: PhoneStore | null = {
  id: 'apple_health',
  maxDays: 90,
  state: async () => (isHealthDataAvailable() ? 'ready' : 'missing'),
  // Apple never tells that the person said no: the answer is only that they were asked.
  ask: () =>
    requestAuthorization({ toRead: [SLEEP, HRV, RESTING, HEART, ...DISTANCES, ENERGY, WORKOUT] }),
  days: async (since) => {
    const options = { limit: ALL, filter: { date: { startDate: since } } };
    const [sleep, hrv, resting] = await Promise.all([
      queryCategorySamples(SLEEP, options),
      queryQuantitySamples(HRV, { ...options, unit: 'ms' }),
      queryQuantitySamples(RESTING, { ...options, unit: 'count/min' }),
    ]);
    const sample = ({ startDate, quantity }: { startDate: Date; quantity: number }) => ({
      at: startDate,
      value: quantity,
    });
    // A "no" looks just like an empty store here.
    if (sleep.length + hrv.length + resting.length === 0) return null;
    return phoneDays({
      asleep: sleep
        .filter(({ value }) => ASLEEP.has(Number(value)))
        .map(({ startDate, endDate }) => ({ from: startDate, to: endDate })),
      hrv: hrv.map(sample),
      restingHr: resting.map(sample),
    });
  },
  workouts: async (since) => {
    const found = await queryWorkoutSamples({
      limit: ALL,
      filter: { date: { startDate: since } },
    });
    const workouts = await Promise.all(
      found.map(async (workout) => {
        const sport = SPORTS[workout.workoutActivityType];
        if (!sport) return [];
        const heart = await workout.getStatistic(HEART, 'count/min').catch(() => undefined);
        const parts = await Promise.all(
          DISTANCES.map((id) => workout.getStatistic(id, 'km').catch(() => undefined)),
        );
        const distance = parts.reduce((sum, part) => sum + (part?.sumQuantity?.quantity ?? 0), 0);
        const energy = await workout.getStatistic(ENERGY, 'kcal').catch(() => undefined);
        return {
          sport,
          from: workout.startDate,
          to: workout.endDate,
          durationSec: Math.round(workout.duration.quantity),
          distanceKm: distance > 0 ? Number(distance.toFixed(2)) : undefined,
          calories: rounded(energy?.sumQuantity?.quantity),
          avgHr: rounded(heart?.averageQuantity?.quantity),
          maxHr: rounded(heart?.maximumQuantity?.quantity),
        };
      }),
    );
    return workouts.flat();
  },
};
