import type { SportId } from '@/types/models';

/** Latitude, longitude and the seconds of the clock when it was there. */
export type TrackPoint = [lat: number, lng: number, sec: number];

export interface Track {
  points: TrackPoint[];
  distanceKm: number;
  /** After a pause the next point starts a new stretch: what was walked meanwhile does not count. */
  broken: boolean;
  climb?: Climb;
}
/** How much was climbed. The altitude of a phone shakes, so small steps do not count. */
interface Climb {
  gainM: number;
  /** The altitude without the shaking, and the last one that counted. */
  smoothM: number;
  baseM: number;
}
export interface Reading {
  lat: number;
  lng: number;
  accuracyM: number | null;
  altitudeM?: number | null;
  altitudeErrorM?: number | null;
  sec: number;
}
export const emptyTrack: Track = { points: [], distanceKm: 0, broken: true };

const RADIUS_KM = 6371;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
export function kmBetween([lat1, lng1]: readonly number[], [lat2, lng2]: readonly number[]) {
  const h =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * RADIUS_KM * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** Worse than this and the point is noise. */
const MAX_ERROR_M = 35;
const MIN_STEP_KM = 0.004;
/** With no point for this long, the app was closed or the sky was lost: nobody knows the way. */
const MAX_GAP_SEC = 120;
const MAX_POINTS = 18_000;
const maxKmh = (sport: SportId) => (sport === 'cycling' || sport === 'triathlon' ? 90 : 32);

export const isPrecise = (accuracyM: number | null) =>
  accuracyM !== null && accuracyM <= MAX_ERROR_M;

const CLIMB_STEP_M = 5;
const MAX_ALTITUDE_ERROR_M = 20;
const SMOOTHING = 0.2;
function addClimb(
  climb: Climb | undefined,
  { altitudeM, altitudeErrorM }: Reading,
  isNewStretch: boolean,
): Climb | undefined {
  if (altitudeM == null || (altitudeErrorM ?? 0) > MAX_ALTITUDE_ERROR_M) return climb;
  if (!climb || isNewStretch) {
    return { gainM: climb?.gainM ?? 0, smoothM: altitudeM, baseM: altitudeM };
  }
  const smoothM = climb.smoothM + (altitudeM - climb.smoothM) * SMOOTHING;
  const step = smoothM - climb.baseM;
  if (Math.abs(step) < CLIMB_STEP_M) return { ...climb, smoothM };
  return { gainM: climb.gainM + Math.max(0, step), smoothM, baseM: smoothM };
}

/** The track with one more reading of the GPS, when it is good enough to count. */
export function addPoint(track: Track, reading: Reading, sport: SportId): Track {
  const { lat, lng, sec } = reading;
  if (!isPrecise(reading.accuracyM) || track.points.length >= MAX_POINTS) return track;
  const point: TrackPoint = [Number(lat.toFixed(6)), Number(lng.toFixed(6)), Math.round(sec)];
  const last = track.points.at(-1);
  if (!last || track.broken || point[2] - last[2] > MAX_GAP_SEC) {
    const climb = addClimb(track.climb, reading, true);
    return { ...track, points: [...track.points, point], broken: false, climb };
  }
  const step = kmBetween(last, point);
  const seconds = point[2] - last[2];
  // Standing still, the GPS keeps moving a little.
  if (step < MIN_STEP_KM || seconds <= 0) return track;
  // A jump: the phone found itself again somewhere else.
  if ((step / seconds) * 3600 > maxKmh(sport)) return { ...track, broken: true };
  return {
    points: [...track.points, point],
    distanceKm: track.distanceKm + step,
    broken: false,
    climb: addClimb(track.climb, reading, false),
  };
}

const PACE_WINDOW_SEC = 30;
/** Seconds per kilometre over the last half minute. */
export function paceNow({ points }: Track, sec: number): number | undefined {
  const recent = points.filter((point) => point[2] >= sec - PACE_WINDOW_SEC);
  if (recent.length < 2) return undefined;
  const km = recent.slice(1).reduce((sum, p, i) => sum + kmBetween(recent[i], p), 0);
  const seconds = recent[recent.length - 1][2] - recent[0][2];
  return km > 0.01 ? seconds / km : undefined;
}

/** A shape on a 0-1 square, north up, for drawing the route. */
export function toSquare(route: readonly (readonly number[])[]) {
  const middle = route.reduce((sum, [lat]) => sum + lat, 0) / route.length;
  // A degree of longitude is shorter away from the equator.
  const flat = route.map(([lat, lng]) => ({ x: lng * Math.cos(rad(middle)), y: -lat }));
  const xs = flat.map(({ x }) => x);
  const ys = flat.map(({ y }) => y);
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  const [wide, high] = [Math.max(...xs) - left, Math.max(...ys) - top];
  const side = Math.max(wide, high) || 1;
  return flat.map(({ x, y }) => ({
    x: 0.5 + (x - left - wide / 2) / side,
    y: 0.5 + (y - top - high / 2) / side,
  }));
}
