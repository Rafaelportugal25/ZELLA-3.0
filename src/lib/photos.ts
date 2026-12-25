import { avatarPicks } from '@/data/photo-picks';
import { photoPool, photoSeed } from '@/data/photos';
import type { SportId } from '@/types/models';

/** Photos of the sport: the camera roll of the demo and the covers offered to everybody. */
export const cameraRoll = (sport: SportId) => photoPool(sport).slice(0, 9).map(photoSeed);

export const MAX_PHOTOS = 4;

/** The picture of a sport that can carry a whole screen. */
const HEROES: Partial<Record<SportId, string>> = {
  run: 'hero-running',
  cycling: 'hero-cycling',
  triathlon: 'hero-cycling',
  hyrox: 'sled',
  crossfit: 'ropes-02',
  strength: 'gym-03',
  swim: 'swim-02',
  yoga: 'yoga-02',
  tennis: 'tennis-01',
  padel: 'padel-02',
  soccer: 'soccer-01',
  beach_tennis: 'beach-01',
};
export const heroSeed = (sport: SportId = 'run') => photoSeed(HEROES[sport] ?? 'hero-running');

/** Same, without a face: it stands for a person of the demo. */
const COVERS: Partial<Record<SportId, string>> = {
  hyrox: 'row',
  crossfit: 'barbell-02',
  strength: 'dumbbells',
  swim: 'swim-03',
};
export const coverSeed = (sport: SportId = 'run') =>
  COVERS[sport] ? photoSeed(COVERS[sport]) : heroSeed(sport);

/** Person → picture, for the people of the demo. */
export const demoAvatars = Object.fromEntries(
  Object.entries(avatarPicks).map(([id, slot]) => [id, photoSeed(slot)]),
);
