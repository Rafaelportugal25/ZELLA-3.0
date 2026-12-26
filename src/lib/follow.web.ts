import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';

import { live } from '@/store/live';

import type * as Native from './follow';

const AWAKE = 'live';

/** The browser stops with the screen off, so it keeps the screen on. */
export const follow: typeof Native.follow = async () => {
  const { granted } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return 'denied';
  void activateKeepAwakeAsync(AWAKE).catch(() => undefined);
  const watching = await Location.watchPositionAsync(
    { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 2000, distanceInterval: 0 },
    ({ coords, timestamp }) =>
      live.moved({
        lat: coords.latitude,
        lng: coords.longitude,
        accuracyM: coords.accuracy,
        altitudeM: coords.altitude,
        altitudeErrorM: coords.altitudeAccuracy,
        at: timestamp,
      }),
  );
  return {
    wasOn: false,
    stop: () => {
      watching.remove();
      void deactivateKeepAwake(AWAKE).catch(() => undefined);
    },
  };
};
