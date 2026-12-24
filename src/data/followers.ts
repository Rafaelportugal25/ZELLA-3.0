import { at } from '@/lib/dates';
import { createRandom } from '@/lib/random';

const DAYS = 365;

/** When each new follower of the demo account arrived, over the last year. */
export function buildFollowers(now: Date): string[] {
  const random = createRandom('followers');
  return Array.from({ length: DAYS }, (_, day) => day)
    .filter(() => random.chance(0.42))
    .map((day) => at(now, -day, 0, 0).toISOString());
}
