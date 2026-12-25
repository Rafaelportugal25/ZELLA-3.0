import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { sports } from '@/data/sports';
import { useIsReal } from '@/hooks/use-auth';
import { elapsedMs, live, useLive } from '@/store/live';

export type TrackingState = 'off' | 'searching' | 'on' | 'denied';

/**
 * Follows the workout by GPS while it runs, with the screen on. Real accounts only.
 */
// PENDENTE(backend): Treino ao vivo: seguir com a tela apagada, que pede o app instalado (expo-task-manager).
export function useTracking(): TrackingState {
  const isReal = useIsReal();
  const running = useLive((s) => s.session !== null && s.session.runningSince !== null);
  const sport = useLive((s) => s.session?.sport);
  const on = isReal && running && sport !== undefined && sports[sport].hasRoute;
  const [state, setState] = useState<Exclude<TrackingState, 'off'>>('searching');

  useEffect(() => {
    if (!on) return;
    let stopped = false;
    let watching: Location.LocationSubscription | undefined;
    void (async () => {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (stopped) return;
      if (!granted) return setState('denied');
      setState('searching');
      watching = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 5 },
        ({ coords }) => {
          const { session } = useLive.getState();
          if (stopped || !session) return;
          setState('on');
          live.moved({
            lat: coords.latitude,
            lng: coords.longitude,
            accuracyM: coords.accuracy,
            sec: elapsedMs(session, Date.now()) / 1000,
          });
        },
        () => setState('searching'),
      );
      if (stopped) watching.remove();
    })().catch(() => setState('denied'));
    return () => {
      stopped = true;
      watching?.remove();
    };
  }, [on]);
  return on ? state : 'off';
}
