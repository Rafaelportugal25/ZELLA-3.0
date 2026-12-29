import { hash } from '@/lib/random';
import type { CityId, SportId } from '@/types/models';

import { photoPicks } from './photo-picks';
import { photoFiles } from './photos.generated';

export interface PhotoEntry {
  source: number;
  /** 480 px. */
  thumb: number;
  /** 480 px, black and white. */
  thumbBw: number;
  blurhash: string;
  /** Where the subject is, when the crop would miss it. */
  focus?: 'top' | 'bottom' | 'left' | 'right';
  photographer: string | null;
  page: string | null;
  description: string;
  sports: string[];
  tags: string[];
}

const PREFIX = 'photo:';

export const photoSeed = (slot: string) => `${PREFIX}${slot}`;

const pools = new Map<string, string[]>();

/** Slots of a sport or of a tag, in the order of the manifest. */
export function photoPool(kind: SportId | CityId | string): string[] {
  const known = pools.get(kind);
  if (known) return known;
  const pool = Object.keys(photoFiles).filter(
    (slot) => photoFiles[slot].sports.includes(kind) || photoFiles[slot].tags.includes(kind),
  );
  pools.set(kind, pool);
  return pool;
}

/** Which photo a seed stands for. The same seed always gives the same one. */
export function slotOf(seed: string, sport?: SportId, city?: CityId): string | null {
  // Sent by a person: nothing in the registry stands for it.
  if (seed.startsWith('storage:')) return null;
  if (seed.startsWith(PREFIX)) {
    const slot = seed.slice(PREFIX.length);
    if (Object.hasOwn(photoFiles, slot)) return slot;
  }
  if (Object.hasOwn(photoPicks, seed)) return photoPicks[seed];
  const pool = city ? photoPool(city) : sport ? photoPool(sport) : [];
  return pool.length > 0 ? pool[hash(seed) % pool.length] : null;
}

export function resolvePhoto(seed: string, sport?: SportId, city?: CityId): PhotoEntry | null {
  const slot = slotOf(seed, sport, city);
  return slot ? photoFiles[slot] : null;
}

/** Who took it, for the mark on the corner. Null when there is no photo. */
export const creditOf = (seed: string, sport?: SportId, city?: CityId) => {
  const photo = resolvePhoto(seed, sport, city);
  return photo && { photographer: photo.photographer, source: 'Unsplash' };
};

/** Everything for the credits screen. */
export const allPhotos = Object.entries(photoFiles).map(([slot, photo]) => ({ slot, ...photo }));
