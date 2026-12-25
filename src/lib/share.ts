import { Platform, Share } from 'react-native';

import { appUrl } from './app-url';

/** Opens the share sheet of the phone. Browsers get the link copied. Says whether it copied. */
export async function share(text: string, path: string): Promise<{ copied: boolean }> {
  if (Platform.OS === 'web') {
    await navigator.clipboard.writeText(appUrl(path));
    return { copied: true };
  }
  await Share.share({
    message: process.env.EXPO_PUBLIC_APP_URL ? `${text}\n${appUrl(path)}` : text,
  });
  return { copied: false };
}
