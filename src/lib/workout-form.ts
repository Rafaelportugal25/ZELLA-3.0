import { differenceInCalendarDays, startOfDay, subDays } from 'date-fns';

import { sports, type MetricId } from '@/data/sports';
import type { NewActivity, SportId, Visibility } from '@/types/models';

import { copy } from './copy';
import { parsePastDate } from './dates';
import { withTime } from './events';
import { formatNumber } from './format';

const e = copy.workoutForm.errors;

/** Metrics a person types. Pace and speed come from distance and time. */
export type FieldId = Exclude<MetricId, 'pace' | 'pace100' | 'speed' | 'time'> | 'calories';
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
  /** The neighborhood goes along only if the person turns it on. */
  showPlace: boolean;
  /** Days before today. Ignored while `base` tells the exact time. */
  daysAgo: number;
  /** "dd/mm/yyyy" of an older day, which takes the place of `daysAgo`. */
  date: string | null;
  /** "HH:mm". Empty when the person does not say: then it is worked out from the time. */
  start: string;
  /** The recorded workout that filled the form, from the watch or the live screen. */
  base: NewActivity | null;
}
export type FormErrors = Partial<Record<FieldId | 'time' | 'date' | 'start', string>>;

const isField = (id: MetricId): id is Exclude<FieldId, 'calories'> =>
  !['pace', 'pace100', 'speed', 'time'].includes(id);
export const fieldsOf = (sport: SportId): FieldId[] => [
  ...sports[sport].metrics.filter(isField),
  'calories',
];

/** Swimmers count in metres. */
export const unitOf = (id: FieldId, sport: SportId): string | undefined =>
  ({
    distance: sport === 'swim' ? 'm' : 'km',
    elevation: 'm',
    hr: 'bpm',
    volume: 'kg',
    calories: 'kcal',
  })[id as string];
const isDecimal = (id: FieldId, sport: SportId) => id === 'distance' && sport !== 'swim';

const RANGE: Record<FieldId, [min: number, max: number]> = {
  distance: [0.01, 500],
  steps: [1, 200_000],
  calories: [1, 20_000],
  elevation: [0, 9000],
  hr: [40, 230],
  sets: [1, 200],
  volume: [1, 200_000],
  matches: [1, 30],
  stations: [1, 40],
};
const MAX_SEC = 24 * 3600;
/** Nobody takes more in a second. */
const MAX_STEPS_SEC = 5;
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
  // Nothing of a workout goes to everybody unless the person says so.
  visibility: 'connections',
  showPlace: false,
  daysAgo: 0,
  date: null,
  start: '',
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
      steps: shown(a.steps),
      calories: shown(a.calories),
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
  photos: base.sport === form.sport ? form.photos : ownPhotos(form.photos),
  base,
});
/** Pictures that the person sent stay with any sport; the ones of the demo are of one. */
const ownPhotos = (photos: string[]) => photos.filter((ref) => ref.startsWith('storage:'));

/** Another sport is another workout: what was recorded no longer applies, what was written does. */
export function changeSport(form: WorkoutForm, sport: SportId): WorkoutForm {
  if (sport === form.sport) return form;
  const { distance, ...fields } = form.fields;
  // Swimmers count in metres: 1500 is not a run of 1,500 km.
  const sameUnit = unitOf('distance', sport) === unitOf('distance', form.sport);
  return {
    ...form,
    sport,
    base: null,
    photos: ownPhotos(form.photos),
    fields: sameUnit ? { ...fields, distance } : fields,
  };
}
/** Without the recorded workout, but with what the person wrote. */
export const clearBase = (form: WorkoutForm): WorkoutForm => ({
  ...emptyForm(form.sport),
  title: form.title === form.base?.title ? '' : form.title,
  description: form.description,
  photos: form.photos,
  visibility: form.visibility,
  showPlace: form.showPlace,
});

/** "Corrida de manhã" */
export function suggestedTitle(sport: SportId, startedAt: Date): string {
  const hour = startedAt.getHours();
  const t = copy.workoutForm.when;
  return `${sports[sport].name} ${hour < 5 ? t.night : hour < 12 ? t.morning : hour < 18 ? t.afternoon : t.night}`;
}

/** When it began, or what is wrong with the day or the hour. */
function startOf(form: WorkoutForm, now: Date): { at: Date } | { errors: FormErrors } {
  if (form.base) return { at: new Date(form.base.startedAt) };
  const older = form.date === null ? null : parsePastDate(form.date, now);
  if (form.date !== null && !older) return { errors: { date: e.date } };
  const daysAgo = older ? differenceInCalendarDays(now, older) : form.daysAgo;
  const day = startOfDay(subDays(now, daysAgo));
  if (form.start) {
    const at = withTime(day, form.start);
    if (!at) return { errors: { start: e.start } };
    const isOver = at.getTime() + secondsOf(form.duration) * 1000 <= now.getTime();
    return isOver ? { at } : { errors: { start: e.future } };
  }
  const at = new Date(subDays(now, daysAgo).getTime() - secondsOf(form.duration) * 1000);
  // One that just ended after midnight began yesterday. On another day, it stays in the chosen one.
  return { at: daysAgo > 0 && at < day ? day : at };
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
  if (values.steps && durationSec && values.steps > durationSec * MAX_STEPS_SEC) {
    errors.steps = e.tooManySteps;
  }
  const start = startOf(form, now);
  if ('errors' in start) Object.assign(errors, start.errors);
  if (Object.keys(errors).length > 0 || 'errors' in start) return { errors, activity: null };

  // What was recorded stays only while it still agrees with what is on the screen.
  const recorded = base && readings(base);
  const sameTime = recorded && secondsOf(recorded.duration) === durationSec;
  const sameDistance = recorded?.fields.distance === form.fields.distance;
  const startedAt = start.at;
  const sameSteps = recorded?.fields.steps === form.fields.steps;
  // The calories came with the time, so they leave with it unless the person typed others.
  const isOldEnergy = base && !sameTime && recorded?.fields.calories === form.fields.calories;
  return {
    errors,
    activity: {
      sport,
      title: form.title.trim() || suggestedTitle(sport, startedAt),
      description: form.description.trim() || undefined,
      startedAt: startedAt.toISOString(),
      durationSec,
      isExact: !base && form.start ? true : undefined,
      // A sport without a box for the distance keeps the one that was recorded.
      distanceKm:
        values.distance ??
        (sameTime && !fieldsOf(sport).includes('distance') ? base?.distanceKm : undefined),
      steps: values.steps,
      elevationM: values.elevation,
      avgHr: values.hr,
      maxHr: recorded?.fields.hr === form.fields.hr ? base?.maxHr : undefined,
      calories: isOldEnergy ? undefined : values.calories,
      sets: values.sets,
      volumeKg: values.volume,
      matches: values.matches,
      stations: values.stations,
      photos: form.photos.length > 0 ? form.photos : undefined,
      neighborhood: form.showPlace ? (base?.neighborhood ?? neighborhood) : '',
      source: base && sameTime && sameDistance && sameSteps ? base.source : 'manual',
      visibility: form.visibility,
    },
  };
}
