import {
  aggregateRecord,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  readRecords,
  requestPermission,
  SdkAvailabilityStatus,
  SleepStageType,
  type RecordResult,
  type RecordType,
} from 'react-native-health-connect';

import type { SportId } from '@/types/models';

import { phoneDays, type PhoneStore, type Span } from './days';

const READ = [
  'SleepSession',
  'HeartRateVariabilityRmssd',
  'RestingHeartRate',
  'ExerciseSession',
  'Distance',
  'HeartRate',
  'ActiveCaloriesBurned',
] as const;

/** Awake in bed is a stage too, which the library does not name. */
const ASLEEP = new Set<number>([
  SleepStageType.SLEEPING,
  SleepStageType.LIGHT,
  SleepStageType.DEEP,
  SleepStageType.REM,
]);

/** The numbers of ExerciseSessionRecord. What the app has no sport for stays out. */
const SPORTS: Record<number, SportId> = {
  8: 'cycling',
  9: 'cycling',
  10: 'crossfit',
  36: 'crossfit',
  56: 'run',
  57: 'run',
  64: 'soccer',
  70: 'strength',
  73: 'swim',
  74: 'swim',
  76: 'tennis',
  81: 'strength',
  83: 'yoga',
};

async function all<T extends RecordType>(type: T, since: Date): Promise<RecordResult<T>[]> {
  const records: RecordResult<T>[] = [];
  let pageToken: string | undefined;
  do {
    const page = await readRecords(type, {
      timeRangeFilter: { operator: 'after', startTime: since.toISOString() },
      pageSize: 1000,
      ...(pageToken ? { pageToken } : null),
    });
    records.push(...page.records);
    pageToken = page.pageToken || undefined;
  } while (pageToken);
  return records;
}
/** What the person did not allow is not read. Any other failure is a failure. */
async function allowed() {
  const granted = new Set((await getGrantedPermissions()).map(({ recordType }) => recordType));
  return <T extends RecordType>(type: T, since: Date) =>
    granted.has(type as never) ? all(type, since) : null;
}
const spanOf = ({ startTime, endTime }: { startTime: string; endTime: string }): Span => ({
  from: new Date(startTime),
  to: new Date(endTime),
});

export const phoneStore: PhoneStore | null = {
  id: 'health_connect',
  // More than this asks for one more permission.
  maxDays: 30,
  state: async () => {
    const status = await getSdkStatus();
    if (status === SdkAvailabilityStatus.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) return 'update';
    return status === SdkAvailabilityStatus.SDK_AVAILABLE ? 'ready' : 'missing';
  },
  ask: async () => {
    await initialize();
    const granted = await requestPermission(
      READ.map((recordType) => ({ accessType: 'read' as const, recordType })),
    );
    return granted.length > 0;
  },
  days: async (since) => {
    await initialize();
    const read = await allowed();
    const [sleep, hrv, resting] = await Promise.all([
      read('SleepSession', since),
      read('HeartRateVariabilityRmssd', since),
      read('RestingHeartRate', since),
    ]);
    if (!sleep && !hrv && !resting) return null;
    return phoneDays({
      asleep: (sleep ?? []).flatMap((session) =>
        // Without the stages, the whole session is all that is known.
        session.stages?.length
          ? session.stages.filter(({ stage }) => ASLEEP.has(stage)).map(spanOf)
          : [spanOf(session)],
      ),
      hrv: (hrv ?? []).map((r) => ({ at: new Date(r.time), value: r.heartRateVariabilityMillis })),
      restingHr: (resting ?? []).map((r) => ({ at: new Date(r.time), value: r.beatsPerMinute })),
    });
  },
  workouts: async (since) => {
    await initialize();
    const sessions = (await (await allowed())('ExerciseSession', since)) ?? [];
    const workouts = await Promise.all(
      sessions.map(async (session) => {
        const sport = SPORTS[session.exerciseType];
        if (!sport) return [];
        const during = {
          timeRangeFilter: {
            operator: 'between' as const,
            startTime: session.startTime,
            endTime: session.endTime,
          },
        };
        const [distance, heart, energy] = await Promise.all([
          aggregateRecord({ recordType: 'Distance', ...during }).catch(() => undefined),
          aggregateRecord({ recordType: 'HeartRate', ...during }).catch(() => undefined),
          aggregateRecord({ recordType: 'ActiveCaloriesBurned', ...during }).catch(() => undefined),
        ]);
        const km = distance?.DISTANCE?.inKilometers ?? 0;
        const span = spanOf(session);
        return {
          ...span,
          sport,
          durationSec: Math.round((span.to.getTime() - span.from.getTime()) / 1000),
          distanceKm: km > 0 ? Number(km.toFixed(2)) : undefined,
          calories: Math.round(energy?.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0) || undefined,
          avgHr: heart?.BPM_AVG || undefined,
          maxHr: heart?.BPM_MAX || undefined,
        };
      }),
    );
    return workouts.flat();
  },
};
