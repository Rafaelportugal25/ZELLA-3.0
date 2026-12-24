import type { ImageSource } from 'expo-image';

import type { SportId } from '@/types/models';

/**
 * Local, freely licensed photos, by sport. Without an entry the app draws generated art.
 * To use the files of APP.md, section 0: `run: [require('@/assets/images/sports/run-1.jpg')]`.
 */
export const sportPhotos: Partial<Record<SportId, (ImageSource | number)[]>> = {};
