import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import {
  createJSONStorage,
  persist,
  type PersistOptions,
  type StateStorage,
} from 'zustand/middleware';

import { cameraRoll } from '@/lib/photos';
import type { SportId } from '@/types/models';

/** A phone or browser that cannot read or write still opens the app, only without the past. */
const safeStorage: StateStorage = {
  getItem: async (name) => {
    try {
      const saved = await AsyncStorage.getItem(name);
      // Something cut in half would hold the app at the splash screen.
      if (saved !== null) JSON.parse(saved);
      return saved;
    } catch {
      return null;
    }
  },
  setItem: (name, value) => AsyncStorage.setItem(name, value).catch(() => undefined),
  removeItem: (name) => AsyncStorage.removeItem(name).catch(() => undefined),
};

const GRADIENTS: Record<string, string> = { ember: 'graphite', forest: 'ink' };

/** ZELLA 2.0 kept pictures as "camera:run:3" and had two colored gradients. */
export const fromVersion2 = <T>(saved: T): T =>
  JSON.parse(
    JSON.stringify(saved)
      .replace(/"camera:(\w+):(\d+)"/g, (_, sport: SportId, index: string) => {
        const photos = cameraRoll(sport);
        return JSON.stringify(photos[Number(index) % photos.length] ?? null);
      })
      .replace(
        /"gradient":"(ember|forest)"/g,
        (_, name: string) => `"gradient":"${GRADIENTS[name]}"`,
      ),
  );

/**
 * A persisted store that holds only data. Services write to it with `setState`;
 * `reset` goes back to the initial value, which is what "Restaurar demonstração" needs.
 */
export function createPersisted<T extends object>(name: string, initial: T, version = 2) {
  const options: PersistOptions<T> = {
    name: `zella.${name}`,
    version,
    storage: createJSONStorage(() => safeStorage),
    migrate: (saved) => fromVersion2(saved as T),
  };
  const store = create<T>()(persist(() => initial, options)) as UseBoundStore<StoreApi<T>> & {
    persist: {
      hasHydrated: () => boolean;
      rehydrate: () => Promise<void> | void;
      onFinishHydration: (listener: () => void) => () => void;
    };
  };
  return Object.assign(store, { reset: () => store.setState(initial, true) });
}
