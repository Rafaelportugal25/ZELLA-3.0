import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { live } from '@/store/live';

import { copy } from './copy';

/*
 * Follows a workout with the screen off. The system starts this file even when the app has no screen,
 * so it is the first thing that `index.ts` loads, and the points go straight to what is saved.
 *
 * "While using the app" is enough: the person starts it with the app open, and the phone shows all the
 * time that it is on (the notice of Android, the blue mark of iOS).
 */

const TASK = 'zella-live';

export interface Follower {
  /** It was already following: the app was closed, and the recording was not. */
  wasOn: boolean;
  stop: () => void;
}

const isOn = () => Location.hasStartedLocationUpdatesAsync(TASK).catch(() => false);
const turnOff = async () => {
  if (await isOn()) await Location.stopLocationUpdatesAsync(TASK);
};

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TASK, async ({ data, error }) => {
  await live.ready();
  // Paused, finished or erased while the app was closed.
  if (!live.isRunning()) return turnOff();
  if (error) return;
  for (const { coords, timestamp } of data.locations) {
    live.moved({
      lat: coords.latitude,
      lng: coords.longitude,
      accuracyM: coords.accuracy,
      altitudeM: coords.altitude,
      altitudeErrorM: coords.altitudeAccuracy,
      at: timestamp,
    });
  }
});

/** Why it cannot follow. `coarse`: only the neighborhood was allowed. `noService`: the phone has it off. */
export type FollowProblem = 'denied' | 'coarse' | 'noService';

export async function follow(): Promise<Follower | FollowProblem> {
  const { granted, android, ios } = await Location.requestForegroundPermissionsAsync();
  if (!granted) return 'denied';
  if (android?.accuracy === 'coarse' || ios?.accuracy === 'reduced') return 'coarse';
  // Without it, the phone accepts the request and never answers.
  if (!(await Location.hasServicesEnabledAsync())) return 'noService';
  const wasOn = await isOn();
  if (!wasOn) {
    await Location.startLocationUpdatesAsync(TASK, {
      accuracy: Location.Accuracy.BestForNavigation,
      timeInterval: 2000,
      // Standing still at a red light is not losing the sky.
      distanceInterval: 0,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: false,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: copy.live.title,
        notificationBody: copy.live.ongoing,
        notificationColor: '#1F4BFF',
      },
    });
  }
  return { wasOn, stop: () => void turnOff().catch(() => undefined) };
}
