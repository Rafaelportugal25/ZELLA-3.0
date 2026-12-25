import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { shareAsync } from 'expo-sharing';
import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { dropFile } from './photo-part';

export type PictureResult = 'shared' | 'saved' | 'denied';

const fileOf = async (view: RefObject<HostInstance | null>, name: string) => {
  const path = await captureRef(view, {
    format: 'png',
    quality: 1,
    result: 'tmpfile',
    fileName: name,
  });
  return `file://${path.replace('file://', '')}`;
};

/** Opens the share sheet of the phone with a picture of what is on screen. */
export async function sharePicture(
  view: RefObject<HostInstance | null>,
  name: string,
): Promise<PictureResult> {
  const file = await fileOf(view, name);
  await shareAsync(file, { mimeType: 'image/png', UTI: 'public.png' });
  dropFile(file);
  return 'shared';
}

/** Keeps the picture in the gallery. Asks only for the right to add, never to look. */
export async function savePicture(
  view: RefObject<HostInstance | null>,
  name: string,
): Promise<PictureResult> {
  const { granted } = await requestPermissionsAsync(true);
  if (!granted) return 'denied';
  const file = await fileOf(view, name);
  await Asset.create(file);
  dropFile(file);
  return 'saved';
}
