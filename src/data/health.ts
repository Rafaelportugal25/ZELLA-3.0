import { at } from '@/lib/dates';
import { createRandom } from '@/lib/random';
import type { HealthDay } from '@/types/models';

const DAYS = 90;
const RACE_DAY = 30;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * 90 days ending today. Recovery drops after Gabriel's last race, climbs back over about
 * ten days and lands on `today` exactly.
 */
export function buildHealth(now: Date, today: number, seed = 'u_gabriel'): HealthDay[] {
  const random = createRandom(`health:${seed}`);
  return Array.from({ length: DAYS }, (_, i) => {
    const daysAgo = DAYS - 1 - i;
    const sinceRace = RACE_DAY - daysAgo;
    const dip = sinceRace >= 1 && sinceRace <= 11 ? 48 * (1 - (sinceRace - 1) / 11) : 0;
    const recovery =
      daysAgo === 0 ? today : Math.round(clamp(72 + random.between(-13, 15) - dip, 12, 98));
    const form = recovery / 100;
    const strain = daysAgo === 0 ? 4.2 : daysAgo === RACE_DAY ? 20.1 : random.between(7, 16);
    return {
      date: at(now, -daysAgo).toISOString(),
      recovery,
      sleepHours: Number((5.4 + form * 2.5 + random.between(-0.3, 0.3)).toFixed(1)),
      sleepQuality: Math.round(clamp(48 + form * 46 + random.between(-4, 4), 0, 100)),
      hrv: Math.round(38 + form * 46 + random.between(-3, 3)),
      restingHr: Math.round(63 - form * 14 + random.between(-1, 1)),
      strain: Number(strain.toFixed(1)),
    };
  });
}
