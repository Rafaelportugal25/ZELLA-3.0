import { sports, type MetricId } from '@/data/sports';
import type { Activity, SportId } from '@/types/models';

import { paceSecPerKm } from './activity';
import { copy } from './copy';
import { formatDuration, formatNumber, paceIn, toUnits, type Units } from './format';

export interface Metric {
  id: MetricId;
  label: string;
  value: string;
  unit?: string;
  /** Raw value, to compare two workouts. */
  raw: number;
  lowerIsBetter?: boolean;
}

const RACKET: SportId[] = ['padel', 'tennis', 'beach_tennis'];
/** Sets of a match are not sets of an exercise. */
export const metricLabel = (id: MetricId | 'calories', sport: SportId) =>
  copy.metrics[id === 'sets' && RACKET.includes(sport) ? 'racketSets' : id];

function metric(id: MetricId, activity: Activity, units: Units): Metric | null {
  const { distanceKm, durationSec, steps, elevationM, avgHr } = activity;
  const { sets, volumeKg, matches, stations } = activity;
  const label = metricLabel(id, activity.sport);
  const pace = paceSecPerKm(activity);
  const count = (raw: number | undefined, unit?: string, decimals = 0) =>
    raw === undefined ? null : { id, label, raw, value: formatNumber(raw, decimals), unit };
  const duration = (raw: number | undefined, unit?: string) =>
    raw === undefined
      ? null
      : { id, label, raw, value: formatDuration(raw), unit, lowerIsBetter: true };

  switch (id) {
    case 'distance':
      return activity.sport === 'swim'
        ? count(distanceKm && distanceKm * 1000, 'm')
        : // The first metres of a workout must not read as zero.
          count(
            distanceKm && toUnits(distanceKm, units),
            units,
            distanceKm && distanceKm < 1 ? 2 : 1,
          );
    case 'pace':
      return duration(pace && paceIn(pace, units), `/${units}`);
    case 'pace100':
      return duration(pace && pace / 10, '/100 m');
    case 'speed':
      return count(pace && 3600 / paceIn(pace, units), `${units}/h`, 1);
    case 'time':
      return { id, label, raw: durationSec, value: formatDuration(durationSec) };
    case 'steps':
      return count(steps || undefined);
    case 'elevation':
      return count(elevationM, 'm');
    case 'hr':
      return count(avgHr, 'bpm');
    case 'sets':
      return count(sets);
    case 'volume':
      return count(volumeKg, 'kg');
    case 'matches':
      return count(matches);
    case 'stations':
      return count(stations);
  }
}

/** "10,0 km", or "1.500 m" for a swim. */
export function distanceText(activity: Activity, units: Units) {
  const distance = metric('distance', activity, units);
  return distance && `${distance.value} ${distance.unit}`;
}

/** The metrics that make sense for the sport and that this workout has, most important first. */
export const activityMetrics = (activity: Activity, units: Units = 'km'): Metric[] =>
  sports[activity.sport].metrics
    .map((id) => metric(id, activity, units))
    .filter((m): m is Metric => m !== null);
