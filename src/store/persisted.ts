import AsyncStorage from '@react-native-async-storage/async-storage';
import { create, type StoreApi, type UseBoundStore } from 'zustand';
import {
  createJSONStorage,
  persist,
  type PersistOptions,
  type StateStorage,
} from 'zustand/middleware';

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

/**
 * A persisted store that holds only data. Services write to it with `setState`;
 * `reset` goes back to the initial value, which is what "Restaurar demonstração" needs.
 */
export function createPersisted<T extends object>(name: string, initial: T, version = 1) {
  const options: PersistOptions<T> = {
    name: `zella.${name}`,
    version,
    storage: createJSONStorage(() => safeStorage),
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
