import { Platform, Share } from 'react-native';

/** Opens the share sheet of the phone. Browsers get the link copied. Says whether it copied. */
export async function share(text: string, path: string): Promise<{ copied: boolean }> {
  if (Platform.OS === 'web') {
    await navigator.clipboard.writeText(`${window.location.origin}${path}`);
    return { copied: true };
  }
  await Share.share({ message: text });
  return { copied: false };
}
