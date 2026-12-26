import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

/** Leaves for a page of Stripe. On the phone it opens over the app; resolves when it closes. */
export async function openPage(url: string) {
  if (Platform.OS === 'web') window.location.assign(url);
  else await WebBrowser.openBrowserAsync(url);
}
