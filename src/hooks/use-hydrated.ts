import { useSyncExternalStore } from 'react';

import { persistedStores } from '@/store';

const subscribe = (notify: () => void) => {
  const stops = persistedStores.map((store) => store.persist.onFinishHydration(notify));
  return () => stops.forEach((stop) => stop());
};

/** True once every persisted store has been read from disk. The splash stays up until then. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => persistedStores.every((store) => store.persist.hasHydrated()),
    () => false,
  );
}
