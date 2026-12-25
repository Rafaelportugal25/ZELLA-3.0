import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';

const KEY = 'zella.offline';
const SAVE_EVERY_MS = 2000;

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
