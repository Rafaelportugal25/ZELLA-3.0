import * as Location from 'expo-location';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect } from 'react';
import { create } from 'zustand';

import { sports } from '@/data/sports';
import { useIsReal } from '@/hooks/use-auth';
import { elapsedMs, live, useLive } from '@/store/live';

export type TrackingState = 'off' | 'searching' | 'on' | 'denied';

type Fix = Exclude<TrackingState, 'off'>;
const useFix = create<{ fix: Fix }>(() => ({ fix: 'searching' }));
const setState = (fix: Fix) => useFix.setState({ fix });
const AWAKE = 'live';

function useIsTracking() {
  const isReal = useIsReal();
  const running = useLive((s) => s.session !== null && s.session.runningSince !== null);
  const sport = useLive((s) => s.session?.sport);
  return isReal && running && sport !== undefined && sports[sport].hasRoute;
}
export function useTrackingState(): TrackingState {
  const fix = useFix((s) => s.fix);
  return useIsTracking() ? fix : 'off';
}

/**
 * Follows the workout by GPS while it runs, on any screen, and keeps the phone awake: with the
 * screen off the system would stop it. Real accounts only.
 */
// PENDENTE(backend): Treino ao vivo: seguir com a tela apagada, que pede o app instalado (expo-task-manager).
export function useTracking() {
  const on = useIsTracking();

  useEffect(() => {
    if (!on) return;
    let stopped = false;
    // The app was closed in the middle: what is missing is not a straight line.
    live.interrupted();
    void activateKeepAwakeAsync(AWAKE).catch(() => undefined);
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
      void deactivateKeepAwake(AWAKE).catch(() => undefined);
    };
  }, [on]);
}
