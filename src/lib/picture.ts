import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

export type PictureResult = 'shared' | 'saved' | 'denied';

const fileOf = (view: RefObject<HostInstance | null>, name: string) =>
  captureRef(view, { format: 'png', quality: 1, result: 'tmpfile', fileName: name });

/** Opens the share sheet of the phone with a picture of what is on screen. */
export async function sharePicture(
  view: RefObject<HostInstance | null>,
  name: string,
): Promise<PictureResult> {
  await shareAsync(`file://${(await fileOf(view, name)).replace('file://', '')}`, {
    mimeType: 'image/png',
    UTI: 'public.png',
  });
  return 'shared';
}

/** Keeps the picture in the gallery. Asks only for the right to add, never to look. */
export async function savePicture(
  view: RefObject<HostInstance | null>,
  name: string,
): Promise<PictureResult> {
  const { granted } = await requestPermissionsAsync(true);
  if (!granted) return 'denied';
  await Asset.create(`file://${(await fileOf(view, name)).replace('file://', '')}`);
  return 'saved';
}
