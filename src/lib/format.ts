/** 1234.5 → "1.234,5". A worklet, so animated counters can call it on the UI thread. */
export function formatNumber(value: number, decimals = 0): string {
  'worklet';
  const [int, frac] = Math.abs(value).toFixed(decimals).split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const text = frac ? `${grouped},${frac}` : grouped;
  return value < 0 && Number(value.toFixed(decimals)) !== 0 ? `-${text}` : text;
}

const pad = (value: number) => String(value).padStart(2, '0');

/** 3725 → "1:02:05", 312 → "5:12". */
export function formatDuration(seconds: number): string {
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export type Units = 'km' | 'mi';

/** "8.200", "82 mil" or "1,2 mi": big counts stay short enough to read. */
export const formatSteps = (steps: number) =>
  steps < 10_000
    ? formatNumber(steps)
    : steps < 999_500
      ? `${formatNumber(steps / 1000)} mil`
      : `${formatNumber(steps / 1_000_000, 1)} mi`;
/** "0,5" or "12": the part of an hour shows only when there is one. */
export const formatHours = (hours: number) =>
  formatNumber(hours, hours < 100 && Math.round(hours * 10) % 10 !== 0 ? 1 : 0);
const KM_PER: Record<Units, number> = { km: 1, mi: 1.609344 };

/** Kilometres in the unit the person chose. */
export const toUnits = (km: number, units: Units) => km / KM_PER[units];
/** Seconds per kilometre, as seconds per kilometre or mile. */
export const paceIn = (secPerKm: number, units: Units) => secPerKm * KM_PER[units];

/** 29.9 → "R$ 29,90". */
export const formatPrice = (reais: number) => `R$ ${formatNumber(reais, 2)}`;
