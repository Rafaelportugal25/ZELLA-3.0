import { Image } from 'expo-image';

import { forgetFaces } from '@/store/faces';

import { forgetOfflineCopy } from './offline-copy';
import { forgetPhotoLinks } from './photo-links';

/** What the app keeps outside its stores. Private pictures must not wait for the next person. */
export async function forgetPerson() {
  forgetFaces();
  forgetPhotoLinks();
  await Promise.allSettled([forgetOfflineCopy(), Image.clearDiskCache(), Image.clearMemoryCache()]);
}
