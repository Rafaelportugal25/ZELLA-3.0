import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';

const KEY = 'zella.offline';
const SAVE_EVERY_MS = 2000;

/** Health and the hours when somebody is out stay on the server, whatever they come inside of. */
const NEVER = new Set([
  'avgHr',
  'maxHr',
  'calories',
  'recovery',
  'sleepHours',
  'sleepQuality',
  'hrv',
  'restingHr',
  'strain',
  'schedule',
  'times',
  'route',
  'age',
]);
/** Any content without what must not be written in the phone or in the browser. */
export const withoutPrivate = <T>(data: T): T =>
  JSON.parse(
    JSON.stringify(data ?? null, (key, value: unknown) => (NEVER.has(key) ? undefined : value)),
  ) as T;

let timer: ReturnType<typeof setTimeout> | undefined;
/** The last content of a real account, in the phone. */
export const offlineCopy: Persister = {
  persistClient: (client: PersistedClient) => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      AsyncStorage.setItem(KEY, JSON.stringify(client)).catch(() => undefined);
    }, SAVE_EVERY_MS);
  },
  restoreClient: async () => {
    try {
      return JSON.parse((await AsyncStorage.getItem(KEY)) ?? 'null') ?? undefined;
    } catch {
      return undefined;
    }
  },
  removeClient: () => forgetOfflineCopy(),
};

/** At the end of a session, nothing of that person stays. */
export async function forgetOfflineCopy() {
  clearTimeout(timer);
  await AsyncStorage.removeItem(KEY).catch(() => undefined);
}
