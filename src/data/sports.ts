import {
  Activity,
  Bike,
  CircleDot,
  Dumbbell,
  Flame,
  Flower2,
  Footprints,
  Goal,
  Medal,
  Sun,
  Trophy,
  Waves,
  type LucideIcon,
} from 'lucide-react-native';

import type { SportId } from '@/types/models';

export type MetricId =
  | 'distance'
  | 'pace'
  | 'pace100'
  | 'speed'
  | 'time'
  | 'steps'
  | 'elevation'
  | 'hr'
  | 'sets'
  | 'volume'
  | 'matches'
  | 'stations';

export interface Sport {
  id: SportId;
  name: string;
  icon: LucideIcon;
  metrics: readonly MetricId[];
  /** Whether a workout has a map. */
  hasRoute: boolean;
}

type Row = [name: string, icon: LucideIcon, hasRoute: boolean, ...metrics: MetricId[]];

const rows: Record<SportId, Row> = {
  run: ['Corrida', Footprints, true, 'distance', 'pace', 'time', 'steps', 'elevation', 'hr'],
  cycling: ['Ciclismo', Bike, true, 'distance', 'speed', 'time', 'elevation', 'hr'],
  hyrox: ['Hyrox', Flame, false, 'time', 'stations', 'steps', 'hr'],
  crossfit: ['CrossFit', Activity, false, 'time', 'sets', 'volume', 'steps', 'hr'],
  triathlon: ['Triathlon', Medal, true, 'distance', 'time', 'elevation', 'hr'],
  swim: ['Natação', Waves, false, 'distance', 'pace100', 'time', 'hr'],
  strength: ['Musculação', Dumbbell, false, 'sets', 'volume', 'time', 'steps', 'hr'],
  padel: ['Padel', CircleDot, false, 'matches', 'sets', 'time', 'steps', 'hr'],
  beach_tennis: ['Beach tennis', Sun, false, 'matches', 'sets', 'time', 'steps', 'hr'],
  tennis: ['Tênis', Trophy, false, 'matches', 'sets', 'time', 'steps', 'hr'],
  soccer: ['Futebol', Goal, false, 'time', 'matches', 'steps', 'hr'],
  yoga: ['Yoga', Flower2, false, 'time', 'hr'],
};

export const sports = Object.fromEntries(
  Object.entries(rows).map(([id, [name, icon, hasRoute, ...metrics]]) => [
    id,
    { id, name, icon, hasRoute, metrics },
  ]),
) as unknown as Record<SportId, Sport>;

/** In the middle of a sentence. Hyrox and CrossFit are names. */
export const sportInText = (id: SportId) =>
  id === 'hyrox' || id === 'crossfit' ? sports[id].name : sports[id].name.toLowerCase();

export const sportList: Sport[] = Object.values(sports);
