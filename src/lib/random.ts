/** Small deterministic generator (mulberry32). The same seed always gives the same sequence. */
export function createRandom(seed: number | string) {
  let state = typeof seed === 'number' ? seed >>> 0 : hash(seed);

  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min: number, max: number) => min + next() * (max - min);
  const int = (min: number, max: number) => Math.floor(between(min, max + 1));
  const pick = <T>(items: readonly T[]): T => {
    if (items.length === 0) throw new Error('pick from an empty list');
    return items[Math.floor(next() * items.length)];
  };
  const sample = <T>(items: readonly T[], amount: number): T[] => {
    const pool = [...items];
    const out: T[] = [];
    while (out.length < amount && pool.length > 0) {
      out.push(pool.splice(Math.floor(next() * pool.length), 1)[0]);
    }
    return out;
  };
  return { next, between, int, pick, sample, chance: (p: number) => next() < p };
}

export type Random = ReturnType<typeof createRandom>;

/** FNV-1a. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
