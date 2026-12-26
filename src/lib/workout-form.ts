import { startOfDay, subDays } from 'date-fns';

import { sports, type MetricId } from '@/data/sports';
import type { NewActivity, SportId, Visibility } from '@/types/models';

import { copy } from './copy';
import { formatNumber } from './format';

const e = copy.workoutForm.errors;

/** Metrics a person types. Pace and speed come from distance and time. */
export type FieldId = Exclude<MetricId, 'pace' | 'pace100' | 'speed' | 'time'>;
export interface Duration {
  h: string;
  m: string;
  s: string;
}

export interface WorkoutForm {
  sport: SportId;
  title: string;
  description: string;
  duration: Duration;
  fields: Partial<Record<FieldId, string>>;
  photos: string[];
  visibility: Visibility;
  /** Days before today. Ignored while `base` tells the exact time. */
  daysAgo: number;
  /** The recorded workout that filled the form, from the watch or the live screen. */
  base: NewActivity | null;
}
export type FormErrors = Partial<Record<FieldId | 'time', string>>;

const isField = (id: MetricId): id is FieldId => !['pace', 'pace100', 'speed', 'time'].includes(id);
export const fieldsOf = (sport: SportId): FieldId[] => sports[sport].metrics.filter(isField);

/** Swimmers count in metres. */
export const unitOf = (id: FieldId, sport: SportId): string | undefined =>
  ({ distance: sport === 'swim' ? 'm' : 'km', elevation: 'm', hr: 'bpm', volume: 'kg' })[
    id as string
  ];
const isDecimal = (id: FieldId, sport: SportId) => id === 'distance' && sport !== 'swim';

const RANGE: Record<FieldId, [min: number, max: number]> = {
  distance: [0.01, 500],
  elevation: [0, 9000],
  hr: [40, 230],
  sets: [1, 200],
  volume: [1, 200_000],
  matches: [1, 30],
  stations: [1, 40],
};
const MAX_SEC = 24 * 3600;
/** Faster than the best in the world, so it is a typo. */
const MAX_KMH: Partial<Record<SportId, number>> = {
  run: 25,
  hyrox: 25,
  soccer: 25,
  swim: 9,
  cycling: 80,
  triathlon: 60,
};

/** Keeps only what makes a number while the person types. */
export function cleanField(id: FieldId, sport: SportId, text: string): string {
  if (!isDecimal(id, sport)) return text.replace(/\D/g, '').slice(0, 6);
  const [whole, ...rest] = text
    .replace(/\./g, ',')
    .replace(/[^\d,]/g, '')
    .split(',');
  return rest.length > 0 ? `${whole.slice(0, 3)},${rest.join('').slice(0, 2)}` : whole.slice(0, 3);
}

const toNumber = (text: string | undefined) => (text ? Number(text.replace(',', '.')) : undefined);
export const secondsOf = ({ h, m, s }: Duration) => Number(h) * 3600 + Number(m) * 60 + Number(s);

export const emptyForm = (sport: SportId): WorkoutForm => ({
  sport,
  title: '',
  description: '',
  duration: { h: '', m: '', s: '' },
  fields: {},
  photos: [],
  visibility: 'public',
  daysAgo: 0,
  base: null,
});

const shown = (value: number | undefined, decimals = 0) =>
  value === undefined ? undefined : formatNumber(value, decimals).replace(/\./g, '');

function readings(a: NewActivity): Pick<WorkoutForm, 'duration' | 'fields'> {
  const km = a.distanceKm;
  return {
    duration: {
      h: String(Math.floor(a.durationSec / 3600)),
      m: String(Math.floor((a.durationSec % 3600) / 60)),
      s: String(a.durationSec % 60),
    },
    fields: {
      distance:
        km === undefined
          ? undefined
          : a.sport === 'swim'
            ? shown(km * 1000)
            : shown(km, 2)?.replace(/,00$|(?<=,\d)0$/, ''),
      elevation: shown(a.elevationM),
      hr: shown(a.avgHr),
      sets: shown(a.sets),
      volume: shown(a.volumeKg),
      matches: shown(a.matches),
      stations: shown(a.stations),
    },
  };
}

/** Fills the form with a recorded workout and keeps what the person had already written. */
export const fillForm = (form: WorkoutForm, base: NewActivity): WorkoutForm => ({
  ...form,
  ...readings(base),
  sport: base.sport,
  title: form.title || base.title,
  photos: base.sport === form.sport ? form.photos : [],
  base,
});

/** "Corrida de manhã" */
export function suggestedTitle(sport: SportId, startedAt: Date): string {
  const hour = startedAt.getHours();
  const t = copy.workoutForm.when;
  return `${sports[sport].name} ${hour < 5 ? t.night : hour < 12 ? t.morning : hour < 18 ? t.afternoon : t.night}`;
}

function startOf(form: WorkoutForm, now: Date): Date {
  if (form.base) return new Date(form.base.startedAt);
  const start = new Date(subDays(now, form.daysAgo).getTime() - secondsOf(form.duration) * 1000);
  // One that just ended after midnight began yesterday. On another day, it stays in the chosen one.
  if (form.daysAgo === 0) return start;
  const day = startOfDay(subDays(now, form.daysAgo));
  return start < day ? day : start;
}

/** Checks the form and builds the workout. `activity` is null while something is wrong. */
export function readForm(
  form: WorkoutForm,
  neighborhood: string,
  now = new Date(),
): { errors: FormErrors; activity: NewActivity | null } {
  const { sport, base } = form;
  const errors: FormErrors = {};
  const durationSec = secondsOf(form.duration);
  if (!durationSec) errors.time = e.time;
  else if (durationSec > MAX_SEC) errors.time = e.tooLong;

  const values: Partial<Record<FieldId, number>> = {};
  for (const id of fieldsOf(sport)) {
    let value = toNumber(form.fields[id]);
    if (value === undefined) continue;
    if (id === 'distance' && sport === 'swim') value /= 1000;
    const [min, max] = RANGE[id];
    // An empty or zero box means "not measured", not a mistake.
    if (value === 0) continue;
    if (value < min || value > max) errors[id] = e.range;
    else values[id] = value;
  }
  const kmh = values.distance && durationSec ? (values.distance / durationSec) * 3600 : 0;
  if (kmh > (MAX_KMH[sport] ?? Infinity)) errors.distance = e.tooFast;
  if (Object.keys(errors).length > 0) return { errors, activity: null };

  // What was recorded stays only while it still agrees with what is on the screen.
  const recorded = base && readings(base);
  const sameTime = recorded && secondsOf(recorded.duration) === durationSec;
  const sameDistance = recorded?.fields.distance === form.fields.distance;
  const startedAt = startOf(form, now);
  return {
    errors,
    activity: {
      sport,
      title: form.title.trim() || suggestedTitle(sport, startedAt),
      description: form.description.trim() || undefined,
      startedAt: startedAt.toISOString(),
      durationSec,
      distanceKm: values.distance,
      elevationM: values.elevation,
      avgHr: values.hr,
      maxHr: recorded?.fields.hr === form.fields.hr ? base?.maxHr : undefined,
      calories: sameTime ? base?.calories : undefined,
      sets: values.sets,
      volumeKg: values.volume,
      matches: values.matches,
      stations: values.stations,
      photos: form.photos.length > 0 ? form.photos : undefined,
      neighborhood: base?.neighborhood ?? neighborhood,
      source: base && sameTime && sameDistance ? base.source : 'manual',
      visibility: form.visibility,
    },
  };
}
