import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import {
  AndroidImportance,
  AndroidNotificationVisibility,
  IosAuthorizationStatus,
} from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { copy } from './copy';

/**
 * Notices of the phone. `off`: not asked yet; `blocked`: the person said no, and only the settings of
 * the phone can change that; `missing`: there is nothing to turn on here (the browser, or an app
 * built without the project of the store service).
 */
export type PushState = 'on' | 'off' | 'blocked' | 'missing';

const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas
  ?.projectId;

// With the app open, the bell of Início already tells. It stays in the list of the phone.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: false,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

const stateOf = ({ granted, canAskAgain, ios }: Notifications.NotificationPermissionsStatus) =>
  granted || ios?.status === IosAuthorizationStatus.PROVISIONAL
    ? 'on'
    : canAskAgain
      ? 'off'
      : 'blocked';

export async function pushState(): Promise<PushState> {
  return projectId ? stateOf(await Notifications.getPermissionsAsync()) : 'missing';
}

/** The question of the system. Android only makes it once a channel exists. */
export async function askPush(): Promise<PushState> {
  if (!projectId) return 'missing';
  await makeChannel();
  return stateOf(await Notifications.requestPermissionsAsync());
}

async function makeChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: copy.push.channel,
    importance: AndroidImportance.DEFAULT,
    // The text on the locked screen has nothing private, and the person may hide even that.
    lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
  });
}

/** Asking for the address also makes the phone announce it: that is not a new one. */
let isAsking = 0;
let known: unknown;

/** The address of this phone for the server, or null when it may not have one. */
export async function pushToken(): Promise<{ token: string; platform: 'ios' | 'android' } | null> {
  if ((await pushState()) !== 'on') return null;
  await makeChannel();
  isAsking += 1;
  try {
    const devicePushToken = await Notifications.getDevicePushTokenAsync();
    known = devicePushToken.data;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
    return { token: data, platform: Platform.OS === 'ios' ? 'ios' : 'android' };
  } finally {
    isAsking -= 1;
  }
}

/** Calls when the phone gets another address. Returns how to stop. */
export function onNewPushToken(listener: () => void) {
  const subscription = Notifications.addPushTokenListener(({ data }) => {
    if (isAsking > 0 || data === known) return;
    known = data;
    listener();
  });
  return () => subscription.remove();
}

/** Calls with where each touched notice leads, also the one that opened the app. */
export function onPushTap(listener: (href: unknown) => void) {
  const open = (response: Notifications.NotificationResponse) => {
    // Otherwise the same one opens again the next time.
    Notifications.clearLastNotificationResponse();
    listener(response.notification.request.content.data?.href);
  };
  const last = Notifications.getLastNotificationResponse();
  if (last) open(last);
  const subscription = Notifications.addNotificationResponseReceivedListener(open);
  return () => subscription.remove();
}

export const clearNotices = () => Notifications.dismissAllNotificationsAsync();
export const openPhoneSettings = () => Linking.openSettings();
