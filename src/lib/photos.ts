import type { SportId } from '@/types/models';

/** Simulated camera roll: each id is the seed of a generated picture (see SportImage). */
export const cameraRoll = (sport: SportId) =>
  Array.from({ length: 9 }, (_, i) => `camera:${sport}:${i}`);

/** The sport a picture of the camera roll was taken in. */
export const sportOfPhoto = (seed: string) => seed.split(':')[1] as SportId;

export const MAX_PHOTOS = 4;

/** How a picture of the camera roll looks, wherever it appears. */
export function cameraLook(seed: string) {
  const [kind, sport, index] = seed.split(':');
  if (kind !== 'camera') return null;
  const i = Number(index) % 3;
  return {
    landscape: ([undefined, 'rio', 'sao_paulo'] as const)[i],
    runners: sport === 'run' ? ([1, 3, 0] as const)[i] : (0 as const),
  };
}
