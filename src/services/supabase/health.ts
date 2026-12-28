import { differenceInMinutes, format, startOfDay, subDays } from 'date-fns';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { WEARABLES } from '@/config/backend';
import { sports } from '@/data/sports';
import { newWorkouts } from '@/lib/health/days';
import { phoneStore } from '@/lib/health/store';
import type { HealthService } from '@/services/types';
import type { DeviceStatus } from '@/store/plan';
import { DeviceId, type HealthDay, type NewActivity } from '@/types/models';

import { ServiceError } from '../errors';
import { myActivities } from './activity';
import { invoke, load, run } from './client';
import { loadMe } from './user';
import { z } from './views';

const DEVICES = ['apple_health', 'health_connect', 'garmin', 'whoop', 'oura'] as const;
/** The version of the text the person said yes to (`copy.devices.consent`). */
const CONSENT_VERSION = '2026-12';
/** Where a maker sends the person back to, in the app of the phone. */
const PHONE_LINK = 'zella://devices';
/** A watch may write a night late. */
const AGAIN_DAYS = 3;
const SYNC_MINUTES = 15;
const WORKOUT_DAYS = 14;

const Connection = z.object({
  id: DeviceId,
  lastSync: z.string().nullable(),
  isBroken: z.boolean(),
});
const Day = z
  .object({
    day: z.string(),
    recovery: z.number(),
    isEstimated: z.boolean(),
    sleepHours: z.number(),
    sleepQuality: z.number(),
    hrv: z.number(),
    restingHr: z.number(),
    strain: z.number(),
  })
  .partial()
  .required({ day: true });

const connections = () => load(z.array(Connection), 'my_devices');
const isWearable = (id: DeviceId): id is 'whoop' | 'oura' => id === 'whoop' || id === 'oura';

async function statusOf(
  id: DeviceId,
  connection: z.infer<typeof Connection> | undefined,
): Promise<DeviceStatus> {
  if (connection) return connection.isBroken ? 'broken' : 'connected';
  // Garmin needs its approval first (BLOQUEIOS.md).
  if (id === 'garmin') return 'soon';
  if (isWearable(id)) return WEARABLES.includes(id) ? 'disconnected' : 'soon';
  if (phoneStore?.id !== id) return 'phone';
  const state = await phoneStore.state();
  return state === 'ready' ? 'disconnected' : state;
}

/** Sends the days of this phone from `since` on. What was erased from the phone goes away too. */
async function sendDays(store: NonNullable<typeof phoneStore>, since: Date) {
  const from = format(since, 'yyyy-MM-dd');
  // The night of the first day began the day before.
  const days = await store.days(subDays(startOfDay(since), 1));
  if (!days) return false;
  const today = format(new Date(), 'yyyy-MM-dd');
  await run('save_health', {
    device: store.id,
    since: from,
    // From 18h on, what is measured is of a night that did not happen yet.
    days: days.filter(({ day }) => day >= from && day <= today).map((day) => ({ ...day })),
  });
  return true;
}

async function finishConnect(code: string, state: string) {
  const { device } = await invoke<{ device: string }>('wearables', {
    action: 'finish',
    code,
    state,
  });
  return DeviceId.parse(device);
}

/** Null when the person closed the page of the maker. */
export function codeIn(url: string) {
  const params = new URL(url).searchParams;
  const [code, state] = [params.get('watch_code'), params.get('watch_state')];
  return code && state ? { code, state } : null;
}

export const healthHistory = async (days: number): Promise<HealthDay[]> => {
  const [found, devices] = await Promise.all([
    load(z.array(Day), 'health_history', { days }),
    connections(),
  ]);
  const today = format(new Date(), 'yyyy-MM-dd');
  // With a watch, today is always there, even before it tells anything.
  if (devices.length > 0 && !found.some(({ day }) => day === today)) found.push({ day: today });
  return found.map(({ day, ...numbers }) => ({
    ...numbers,
    date: startOfDay(new Date(`${day}T12:00`)).toISOString(),
  }));
};

export const health: HealthService = {
  devices: async () => {
    const connected = await connections();
    return Promise.all(
      DEVICES.map(async (id) => {
        const connection = connected.find((c) => c.id === id);
        return {
          id,
          status: await statusOf(id, connection),
          lastSync: connection?.lastSync ?? null,
        };
      }),
    );
  },
  connect: async (id, onStatus) => {
    onStatus('connecting');
    if (isWearable(id)) {
      const isPhone = Platform.OS !== 'web';
      const { url } = await invoke<{ url: string }>('wearables', {
        action: 'start',
        device: id,
        isPhone,
        version: CONSENT_VERSION,
      });
      if (!isPhone) {
        window.location.assign(url);
        // The page is leaving: nothing comes after it.
        return new Promise(() => undefined);
      }
      const result = await WebBrowser.openAuthSessionAsync(url, PHONE_LINK);
      // Android also opens the link as a screen, and that one finishes it.
      if (result.type !== 'success' || Platform.OS === 'android') return;
      const answer = codeIn(result.url);
      if (!answer) throw new ServiceError('not_allowed');
      onStatus('importing');
      await finishConnect(answer.code, answer.state);
      return;
    }
    if (phoneStore?.id !== id) throw new ServiceError('not_allowed');
    if (!(await phoneStore.ask())) throw new ServiceError('not_allowed');
    onStatus('importing');
    await run('connect_health', { device: id, version: CONSENT_VERSION });
    await sendDays(phoneStore, subDays(new Date(), phoneStore.maxDays));
  },
  finishConnect,
  disconnect: async (id) => {
    await run('disconnect_health', { device: id });
  },
  sync: async () => {
    if (!phoneStore) return false;
    const mine = (await connections()).find(({ id }) => id === phoneStore?.id);
    if (!mine) return false;
    const last = mine.lastSync && new Date(mine.lastSync);
    if (last && differenceInMinutes(new Date(), last) < SYNC_MINUTES) return false;
    const oldest = subDays(new Date(), phoneStore.maxDays);
    const since = last ? subDays(last, AGAIN_DAYS) : oldest;
    return sendDays(phoneStore, since < oldest ? oldest : since);
  },
  workouts: async () => {
    if (!phoneStore) return null;
    if (!(await connections()).some(({ id }) => id === phoneStore?.id)) return null;
    const since = subDays(new Date(), WORKOUT_DAYS);
    const [found, known, me] = await Promise.all([
      phoneStore.workouts(since),
      myActivities(subDays(since, 1)),
      loadMe(),
    ]);
    const spans = known.map(({ startedAt, durationSec }) => ({
      from: new Date(startedAt),
      to: new Date(Date.parse(startedAt) + durationSec * 1000),
    }));
    return newWorkouts(found, spans).map(({ from, to: _, ...workout }): NewActivity => ({
      ...workout,
      title: sports[workout.sport].name,
      startedAt: from.toISOString(),
      neighborhood: me.neighborhood,
      source: 'watch',
      visibility: 'connections',
    }));
  },
  history: healthHistory,
  // Only the demo pretends.
  simulateRecovery: () => Promise.reject(new ServiceError('not_allowed')),
};
