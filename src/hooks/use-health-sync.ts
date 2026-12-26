import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { services } from '@/services';
import { useSession } from '@/store/session';

import { useIsReal } from './use-auth';

/** Reads what is new in the health store of the phone when the app opens, or comes back to it. */
export function useHealthSync() {
  const isReal = useIsReal();
  const userId = useSession((s) => s.userId);
  const client = useQueryClient();
  useEffect(() => {
    if (!isReal) return;
    const sync = () =>
      void services.health.sync().then(
        (isNew) => {
          if (!isNew) return;
          for (const key of ['devices', 'health', 'plan', 'watchWorkouts', 'insights']) {
            void client.invalidateQueries({ queryKey: [key] });
          }
        },
        // It is tried again at the next opening.
        () => undefined,
      );
    sync();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') sync();
    });
    return () => subscription.remove();
  }, [client, isReal, userId]);
}
