import type { Activity } from '@/types/models';

import { toUnits, type Units } from './format';
import { createRandom } from './random';
import { kmBetween } from './track';

export function paceSecPerKm({
  distanceKm,
  durationSec,
}: Pick<Activity, 'distanceKm' | 'durationSec'>) {
  return distanceKm ? durationSec / distanceKm : undefined;
}

export interface Split {
  /** 1 for the first kilometre or mile. */
  number: number;
  /** In the chosen unit; the last one is usually shorter than 1. */
  length: number;
  durationSec: number;
}

/** Splits of one kilometre or mile that always add up to the activity time. */
export function buildSplits(activity: Activity, units: Units = 'km'): Split[] {
  const { distanceKm, durationSec, id } = activity;
  if (!distanceKm) return [];
  const distance = toUnits(distanceKm, units);
  const random = createRandom(`splits:${id}`);
  const lengths = Array.from({ length: Math.ceil(distance - 1e-9) }, (_, i) =>
    Math.min(1, distance - i),
  );
  const weights = lengths.map((length) => length * random.between(0.95, 1.05));
  const total = weights.reduce((sum, w) => sum + w, 0);

  // Rounding the running total, not each split, keeps the sum exact.
  let elapsed = 0;
  let previous = 0;
  return lengths.map((length, i) => {
    elapsed += (weights[i] / total) * durationSec;
    const rounded = Math.round(elapsed);
    const split = { number: i + 1, length, durationSec: rounded - previous };
    previous = rounded;
    return split;
  });
}

/** Splits as they happened, from a route with times. The distance follows the one of the workout. */
export function measuredSplits(
  activity: Activity,
  route: number[][],
  units: Units = 'km',
): Split[] {
  const { distanceKm, durationSec } = activity;
  if (!distanceKm || route.length < 3 || route.some((point) => point.length < 3)) return [];
  let covered = 0;
  const marks = route.map((point, i) => {
    if (i > 0) covered += kmBetween(route[i - 1], point);
    return { at: covered, sec: point[2] };
  });
  if (covered === 0) return [];
  const total = toUnits(distanceKm, units);
  const secondAt = (distance: number) => {
    const wanted = (distance / total) * covered;
    const next = marks.findIndex(({ at }) => at >= wanted);
    if (next <= 0) return next === 0 ? 0 : durationSec;
    const [a, b] = [marks[next - 1], marks[next]];
    return a.sec + ((wanted - a.at) / (b.at - a.at || 1)) * (b.sec - a.sec);
  };
  const count = Math.ceil(total - 1e-9);
  return Array.from({ length: count }, (_, i) => {
    const end = Math.min(i + 1, total);
    const finish = i === count - 1 ? durationSec : Math.round(secondAt(end));
    return { number: i + 1, length: end - i, durationSec: finish - Math.round(secondAt(i)) };
  }).filter(({ durationSec: sec }) => sec > 0);
}

/** Closed route on a 0-1 square, stable for each activity. Drawn by ActivityMap. */
export function buildRoute(activityId: string, points = 48): { x: number; y: number }[] {
  const random = createRandom(`route:${activityId}`);
  const waves = [2, 3, 5].map((frequency) => ({
    frequency,
    size: random.between(0.03, 0.13) / Math.sqrt(frequency),
    phase: random.between(0, Math.PI * 2),
  }));
  const stretch = random.between(0.6, 1);
  return Array.from({ length: points }, (_, i) => {
    const angle = (i / (points - 1)) * Math.PI * 2;
    const r = waves.reduce(
      (sum, w) => sum + w.size * Math.sin(w.frequency * angle + w.phase),
      0.28,
    );
    return { x: 0.5 + r * Math.cos(angle), y: 0.5 + r * Math.sin(angle) * stretch };
  });
}

/** Heart rate over the workout. Its mean and its peak are exactly the ones of the activity. */
export function buildHeartRate(activity: Activity, points = 48): number[] {
  const { avgHr, maxHr, id } = activity;
  if (!avgHr || !maxHr || maxHr <= avgHr) return [];
  const random = createRandom(`hr:${id}`);
  const noise = Array.from({ length: points }, () => random.between(-0.09, 0.09));
  const curve = (warmUp: number) => {
    let drift = 0;
    const shape = noise.map((step, i) => {
      const t = i / (points - 1);
      drift = drift * 0.7 + step;
      return 1 - Math.exp(-t * 14) * warmUp + t * 0.14 + drift;
    });
    const mean = shape.reduce((sum, v) => sum + v, 0) / points;
    const scale = (maxHr - avgHr) / (Math.max(...shape) - mean);
    return shape.map((v) => avgHr + (v - mean) * scale);
  };
  // A maximum far above the average stretches the curve; a gentler start keeps it believable.
  for (let warmUp = 0.7; warmUp > 0; warmUp -= 0.1) {
    const series = curve(warmUp);
    if (Math.min(...series) >= avgHr * 0.6) return series;
  }
  return curve(0);
}

/** Zones start at these fractions of the maximum heart rate. Below the first, it is still zone 1. */
export const ZONE_STARTS = [0.5, 0.6, 0.7, 0.8, 0.9] as const;

/** Seconds in each of the five zones. They add up to the time of the workout. */
export function heartRateZones(series: number[], durationSec: number, age: number): number[] {
  if (series.length === 0) return [];
  const limit = Math.max(220 - age, ...series);
  const samples = ZONE_STARTS.map(() => 0);
  for (const hr of series) {
    samples[
      Math.max(
        0,
        ZONE_STARTS.findLastIndex((start) => hr >= start * limit),
      )
    ]++;
  }
  let counted = 0;
  let previous = 0;
  return samples.map((amount) => {
    counted += amount;
    const until = Math.round((counted / series.length) * durationSec);
    const seconds = until - previous;
    previous = until;
    return seconds;
  });
}
