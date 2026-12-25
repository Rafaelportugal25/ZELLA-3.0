import type { SportId } from '@/types/models';

import { createRandom } from './random';

/** What a typical amateur does. Sports without `kmh` are not measured by distance. */
const TYPICAL: Record<SportId, { kmh?: number; hr: number; kcalPerHour: number }> = {
  run: { kmh: 11.2, hr: 152, kcalPerHour: 720 },
  cycling: { kmh: 27, hr: 142, kcalPerHour: 560 },
  hyrox: { kmh: 8.5, hr: 161, kcalPerHour: 700 },
  crossfit: { hr: 156, kcalPerHour: 520 },
  triathlon: { kmh: 23, hr: 146, kcalPerHour: 640 },
  swim: { kmh: 2.9, hr: 140, kcalPerHour: 520 },
  strength: { hr: 124, kcalPerHour: 430 },
  padel: { hr: 138, kcalPerHour: 450 },
  beach_tennis: { hr: 142, kcalPerHour: 450 },
  tennis: { hr: 140, kcalPerHour: 450 },
  soccer: { kmh: 6.2, hr: 150, kcalPerHour: 580 },
  yoga: { hr: 92, kcalPerHour: 180 },
};

const RESTING_HR = 74;
const WARM_UP_SEC = 100;

export interface LiveStats {
  distanceKm?: number;
  /** Seconds per kilometre right now. */
  paceSec?: number;
  /** Needs a sensor. */
  hr?: number;
}
export interface SimulatedStats extends LiveStats {
  hr: number;
  avgHr: number;
  maxHr: number;
  calories: number;
}

/** Demo: simulated sensors after `sec` seconds. Same seed and time, same numbers; distance only grows. */
export function liveStats(sport: SportId, seed: string, sec: number): SimulatedStats {
  const { kmh, hr: target, kcalPerHour } = TYPICAL[sport];
  const random = createRandom(`live:${seed}`);
  const waves = [97, 41].map((period, i) => ({
    speed: (Math.PI * 2) / period,
    size: [0.05, 0.03][i],
    phase: random.between(0, Math.PI * 2),
  }));
  const wave = (t: number) =>
    waves.reduce((sum, w) => sum + w.size * Math.sin(w.speed * t + w.phase), 0);
  const heart = (t: number) =>
    RESTING_HR + (target - RESTING_HR) * (1 - Math.exp(-t / WARM_UP_SEC)) + wave(t) * 60;

  const samples = 120;
  let sum = 0;
  let maxHr = 0;
  for (let i = 0; i <= samples; i++) {
    const value = heart((sec * i) / samples);
    sum += value;
    maxHr = Math.max(maxHr, value);
  }
  const stats: SimulatedStats = {
    hr: Math.round(heart(sec)),
    avgHr: Math.round(sum / (samples + 1)),
    maxHr: Math.round(maxHr),
    calories: Math.round((kcalPerHour * sec) / 3600),
  };
  if (!kmh) return stats;
  // The exact integral of the speed, so distance and pace always agree.
  const covered = waves.reduce(
    (total, w) =>
      total + (w.size / w.speed) * (Math.cos(w.phase) - Math.cos(w.speed * sec + w.phase)),
    sec,
  );
  return {
    ...stats,
    distanceKm: (kmh * covered) / 3600,
    paceSec: 3600 / (kmh * (1 + wave(sec))),
  };
}
