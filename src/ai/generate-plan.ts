import { addDays, differenceInCalendarDays, startOfWeek } from 'date-fns';

import type {
  GoalKind,
  Level,
  PlanAdjustment,
  PlannedWorkout,
  PlanPhase,
  SportId,
  TrainingTime,
} from '@/types/models';

import { defaultMinutes, HARD_ZONE, session, type SessionKind } from './library';

export interface PlanInput {
  sports: SportId[];
  level: Level;
  times: TrainingTime[];
  goal?: GoalKind;
  race?: { date: Date; sport: SportId };
  /** Today's recovery, 0 to 100. Undefined without a device. */
  recovery?: number;
  /** Average minutes per week in the last four weeks. */
  recentMinutes?: number;
  /** False for the free model week: same week every week, no race and no recovery. */
  isAdaptive: boolean;
  /** Day of the main session. Monday when it is not given. */
  anchor?: Date;
}

export interface EngineDay {
  date: Date;
  workout: PlannedWorkout | null;
  phase: PlanPhase;
  /** True on the lighter week that comes every four. */
  isLight: boolean;
  /** Only today, and only when recovery is known. */
  adjustment?: PlanAdjustment;
}

type Role = 'key' | 'long' | 'support' | 'easy' | 'speed' | 'mobility';
type Pattern = (Role | null)[];

/** Counted from the day of the main session. Two high intensity days are never neighbours. */
const WHOLE_WEEK: Record<number, Pattern> = {
  3: ['key', null, 'easy', null, null, 'long', null],
  4: ['key', 'easy', null, 'support', null, null, 'long'],
  5: ['key', 'easy', 'support', null, 'speed', null, 'long'],
  6: ['key', 'easy', 'support', 'speed', 'mobility', null, 'long'],
};
const WEEKDAYS: Record<number, Pattern> = {
  3: ['key', null, 'easy', null, 'long', null, null],
  4: ['key', 'easy', null, 'support', 'long', null, null],
  5: ['key', 'easy', 'support', 'speed', 'long', null, null],
};
const WEEKEND: Pattern = [null, null, null, null, null, 'key', 'long'];

const LEVEL_SESSIONS: Record<Level, number> = { beginner: 3, intermediate: 4, advanced: 5 };
const LEVEL_VOLUME: Record<Level, number> = { beginner: 0.7, intermediate: 1, advanced: 1.2 };
/** Goals that ask for one more session a week. */
const DEMANDING: GoalKind[] = ['race', 'compete', 'faster_stronger'];
const LUNCH_MINUTES = 50;
const TAPER_DAYS = 14;
const LOAD_GROWTH = 1.05;

/** 3 to 4 sessions for beginners, 4 to 5 for intermediate and 5 to 6 for advanced athletes. */
export function sessionsPerWeek({ level, goal, isAdaptive }: PlanInput) {
  if (!isAdaptive) return level === 'beginner' ? 3 : 5;
  return LEVEL_SESSIONS[level] + (goal && DEMANDING.includes(goal) ? 1 : 0);
}

function patternFor(input: PlanInput): Pattern {
  const count = sessionsPerWeek(input);
  const weekend = input.times.includes('weekend');
  const weekdays = input.times.some((time) => time !== 'weekend');
  if (weekend && !weekdays) return WEEKEND;
  return weekend ? WHOLE_WEEK[count] : WEEKDAYS[Math.min(count, 5)];
}

const AFFINITY: Record<Exclude<Role, 'mobility' | 'key'>, Partial<Record<SportId, number>>> = {
  long: { run: 3, cycling: 3, triathlon: 2, swim: 1 },
  support: { strength: 4, swim: 2, yoga: 2, crossfit: 1 },
  easy: { run: 3, swim: 2, cycling: 2, yoga: 1 },
  speed: { run: 3, cycling: 2, swim: 2, triathlon: 1 },
};

/** Gives a sport to each role, using all of them before repeating one. */
function sportsFor(input: PlanInput, pattern: Pattern): Record<Role, SportId> {
  const race = input.isAdaptive ? input.race : undefined;
  const pool = [...new Set(race ? [race.sport, ...input.sports] : input.sports)];
  const used = new Set<SportId>([pool[0]]);
  const chosen: Record<Role, SportId> = {
    key: pool[0],
    long: pool[0],
    support: pool[0],
    easy: pool[0],
    speed: pool[0],
    mobility: 'yoga',
  };
  (['long', 'support', 'easy', 'speed'] as const)
    .filter((role) => pattern.includes(role))
    .forEach((role) => {
      const score = (sport: SportId) => (AFFINITY[role][sport] ?? 0) + (used.has(sport) ? 0 : 10);
      chosen[role] = pool.reduce((best, sport) => (score(sport) > score(best) ? sport : best));
      used.add(chosen[role]);
    });
  return chosen;
}

/** How far the plan is from the race, in the four stages of APP.md, 11.1, and what follows it. */
export function phaseFor(daysToRace: number | undefined): PlanPhase {
  if (daysToRace === undefined || daysToRace < -9) return 'open';
  if (daysToRace < 0) return 'recover';
  if (daysToRace === 0) return 'race';
  if (daysToRace <= TAPER_DAYS) return 'taper';
  if (daysToRace <= 35) return 'peak';
  return daysToRace <= 70 ? 'build' : 'base';
}

/**
 * Share of the full week. Going back from the race: two weeks of taper, three full ones, then
 * each loaded week is 5% smaller than the next, with a lighter week every four.
 */
function volumeFor(day: Date, daysToRace: number | undefined) {
  if (daysToRace === undefined || daysToRace < -9) {
    const cycle = Math.floor(differenceInCalendarDays(day, new Date(2024, 0, 1)) / 7) % 4;
    return { volume: [0.93, 1, 1.07, 0.75][cycle], isLight: cycle === 3 };
  }
  if (daysToRace <= 7) return { volume: 0.5, isLight: false };
  if (daysToRace <= TAPER_DAYS) return { volume: 0.7, isLight: false };
  const weeksOut = Math.ceil(daysToRace / 7) - 1;
  if (weeksOut <= 4) return { volume: 1, isLight: false };
  const steps = weeksOut - 4 - Math.ceil((weeksOut - 4) / 4);
  const isLight = (weeksOut - 5) % 4 === 0;
  const volume = Math.max(0.7, LOAD_GROWTH ** -steps) * (isLight ? 0.75 : 1);
  return { volume, isLight };
}

const ROLE_KIND: Record<Role, SessionKind> = {
  key: 'hard',
  long: 'long',
  support: 'steady',
  easy: 'easy',
  speed: 'fast',
  mobility: 'mobility',
};

/** Each role rounds to 5 minutes at a different point, so the week never grows all at once. */
const ROUND_AT: Record<Role, number> = {
  key: 0.5,
  long: 0.3,
  support: 0.1,
  easy: 0.7,
  speed: 0.9,
  mobility: 0.5,
};
const toStep = (minutes: number, role: Role) => Math.floor(minutes / 5 + ROUND_AT[role] + 1e-6) * 5;

const WHY: Record<Role, string> = {
  key: 'É o treino que mais puxa sua evolução na semana.',
  long: 'Constrói a base que sustenta todo o resto.',
  support: 'Dá resistência sem desgastar.',
  easy: 'Recupera do treino forte sem parar.',
  speed: 'Velocidade para sustentar ritmos mais altos.',
  mobility: 'Dia leve para chegar bem ao treino longo.',
};
const WHY_KEY_RACE = 'Aproxima você do ritmo da prova.';
const WHY_STRENGTH = 'Força segura o ritmo quando o cansaço chega.';
const WHY_TAPER = 'Polimento: menos volume para chegar com energia à prova.';
const WHY_LIGHT = 'Semana mais leve, para o corpo absorver o treino.';

/** Intensity that fits the level, the goal and how far the race is. */
function kindFor(role: Role, input: PlanInput, phase: PlanPhase, daysToRace?: number): SessionKind {
  const kind = ROLE_KIND[role];
  if (phase === 'recover') return role === 'mobility' ? kind : 'easy';
  if (kind !== 'hard' && kind !== 'fast') return kind;
  if (phase === 'taper' && daysToRace !== undefined && daysToRace < 4) return 'easy';
  const isGentle =
    input.level === 'beginner' ||
    phase === 'base' ||
    (input.isAdaptive && input.goal !== undefined && !DEMANDING.includes(input.goal));
  return isGentle ? 'steady' : kind;
}

/** Rules of APP.md, 11.1: 33 and below swaps a strong session, 34 to 66 takes one zone off. */
export function adjustForRecovery(
  workout: PlannedWorkout,
  recovery: number,
): { workout: PlannedWorkout; kind: PlanAdjustment['kind'] } {
  if (recovery <= 33 && workout.zone >= 3) {
    const why = `Recuperação baixa (${recovery}%). O plano sugere um treino leve hoje.`;
    return { workout: session(workout.sport, 'mobility', { why }), kind: 'swapped' };
  }
  if (recovery > 33 && recovery <= 66 && workout.zone >= 2) {
    const why = `Sua recuperação está em ${recovery}%, então o treino desceu uma zona.`;
    return { workout: { ...workout, zone: workout.zone - 1, why }, kind: 'eased' };
  }
  const why =
    recovery >= 67 && workout.zone >= HARD_ZONE
      ? `Hoje é forte porque sua recuperação está em ${recovery}%.`
      : `Sua recuperação está em ${recovery}% e o treino de hoje já combina com ela.`;
  return { workout: { ...workout, why }, kind: 'kept' };
}

const raceDay = (sport: SportId): PlannedWorkout => ({
  ...session(sport, 'hard', { why: 'Você treinou para isto. Boa prova!', minutes: 95 }),
  title: 'Dia da prova',
  blocks: [
    { phase: 'warmup', text: 'Ritmo leve e ativação', minutes: 15 },
    { phase: 'main', text: 'A prova. Comece controlado', minutes: 70 },
    { phase: 'cooldown', text: 'Caminhada e hidratação', minutes: 10 },
  ],
});

/** The plan for `days` days from `from`. Same input, same plan. */
export function generatePlan(input: PlanInput, now: Date, from: Date, days: number): EngineDay[] {
  const pattern = patternFor(input);
  const chosen = sportsFor(input, pattern);
  const anchor = input.anchor ?? startOfWeek(now, { weekStartsOn: 1 });
  const race = input.isAdaptive ? input.race : undefined;

  const fullWeek = pattern.reduce(
    (sum, role) => sum + (role ? defaultMinutes(ROLE_KIND[role]) : 0),
    0,
  );
  const base = fullWeek * LEVEL_VOLUME[input.level];
  // Never more than 10% over what the athlete has been doing, with a floor for who is starting.
  const cap =
    input.isAdaptive && input.recentMinutes
      ? Math.min(1, Math.max(0.7, (input.recentMinutes * 1.1) / base))
      : 1;

  return Array.from({ length: days }, (_, i) => {
    const date = addDays(from, i);
    const daysToRace = race ? differenceInCalendarDays(race.date, date) : undefined;
    const phase = phaseFor(daysToRace);
    const { volume, isLight } = input.isAdaptive
      ? volumeFor(date, daysToRace)
      : { volume: 1, isLight: false };
    const day = { date, phase, isLight };

    if (race && daysToRace === 0) return { ...day, workout: raceDay(race.sport) };
    if (daysToRace === 1) {
      const why = 'Só para soltar o corpo. Amanhã é dia de prova.';
      return { ...day, workout: session('yoga', 'mobility', { why, minutes: 20 }) };
    }
    // Rest two days before the race and the two days after it.
    if (daysToRace === 2 || daysToRace === -1 || daysToRace === -2) {
      return { ...day, workout: null };
    }

    const offset = differenceInCalendarDays(date, anchor);
    const role = pattern[((offset % 7) + 7) % 7];
    if (!role) return { ...day, workout: null };

    const kind = kindFor(role, input, phase, daysToRace);
    const sport = chosen[role];
    let minutes = defaultMinutes(kind) * LEVEL_VOLUME[input.level] * volume * cap;
    if (phase === 'recover') minutes = 30;
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const onlyLunch = !input.times.some((time) => time === 'early' || time === 'evening');
    if (!isWeekend && onlyLunch) minutes = Math.min(minutes, LUNCH_MINUTES);

    const why =
      phase === 'taper'
        ? WHY_TAPER
        : isLight
          ? WHY_LIGHT
          : role === 'key' && race
            ? WHY_KEY_RACE
            : sport === 'strength' && role === 'support'
              ? WHY_STRENGTH
              : WHY[role];
    const workout = session(sport, kind, { why, minutes: toStep(minutes, role) });

    if (input.isAdaptive && input.recovery !== undefined && offsetFrom(now, date) === 0) {
      const adjusted = adjustForRecovery(workout, input.recovery);
      return {
        ...day,
        workout: adjusted.workout,
        adjustment: { kind: adjusted.kind, recovery: input.recovery, before: workout },
      };
    }
    return { ...day, workout };
  });
}

const offsetFrom = (now: Date, date: Date) => differenceInCalendarDays(date, now);
