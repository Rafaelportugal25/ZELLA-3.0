import { photoPool, photoSeed } from '@/data/photos';
import type { SportId } from '@/types/models';

/** Simulated camera roll: photos of the sport. Each id is a seed of `Photo`. */
export const cameraRoll = (sport: SportId) => photoPool(sport).slice(0, 9).map(photoSeed);

export const MAX_PHOTOS = 4;
