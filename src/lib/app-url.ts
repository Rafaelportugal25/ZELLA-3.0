import { Platform } from 'react-native';

/** The public address of the app. In the browser, the one that is open. */
export const appUrl = (path: string) =>
  Platform.OS === 'web'
    ? `${window.location.origin}${process.env.EXPO_BASE_URL ?? ''}${path}`
    : `${process.env.EXPO_PUBLIC_APP_URL ?? 'zella:/'}${path}`;
