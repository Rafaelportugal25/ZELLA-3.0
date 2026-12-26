import { addDays, addMonths, differenceInCalendarDays, isSameDay } from 'date-fns';

import { sportInText } from '@/data/sports';
import { formatDay } from '@/lib/dates';
import { plain } from '@/lib/text';
import {
  CoachReply,
  type CoachIntent,
  type PlanChange,
  type PlanDay,
  type PlannedWorkout,
  type SportId,
} from '@/types/models';

import { generatePlan, type PlanInput } from './generate-plan';
import { HARD_ZONE, isHard, kindOf, minutesOf, session, type SessionKind } from './library';
import { DANGER_TEXT, dangerIn, hurts } from './safety';

export interface CoachContext {
  now: Date;
  /** Consecutive days, from yesterday or before to at least 13 days ahead. */
  days: PlanDay[];
  input: PlanInput;
  /** The same days as they were made, before the coach changed any. */
  original?: (PlannedWorkout | null)[];
  /** Name of the race the athlete is training for. */
  raceName?: string;
}

/* ---------- Reading what the person wrote ---------- */

const WEEKDAYS = [
  /\bdomingos?\b/,
  /\bsegundas?\b/,
  /\btercas?\b/,
  /\bquartas?\b/,
  /\bquintas?\b/,
  /\bsextas?\b/,
  /\bsabados?\b/,
];

const SPORT_WORDS: [SportId, RegExp][] = [
  ['beach_tennis', /\bbeach( tennis| tenis)?\b/],
  ['cycling', /\b(bike|bicicleta|pedal|pedalar|ciclismo)\b/],
  ['swim', /\b(natacao|nadar|nado|piscina)\b/],
  ['strength', /\b(musculacao|academia|treino de forca)\b/],
  ['yoga', /\b(yoga|ioga|mobilidade|alongamento)\b/],
  ['hyrox', /\bhyrox\b/],
  ['crossfit', /\bcrossfit\b/],
  ['padel', /\bpadel\b/],
  ['tennis', /\btenis\b/],
  ['soccer', /\b(futebol|pelada)\b/],
  ['triathlon', /\b(triathlon|triatlo)\b/],
  ['run', /\b(corrida|correr|rodagem)\b/],
];

const NUMBERS = 'um dois tres quatro cinco seis sete oito nove dez onze doze'.split(' ');

/** Days named in the message, from today on, in the order they were written. */
export function daysIn(text: string, now: Date): Date[] {
  const found: { at: number; date: Date }[] = [];
  const add = (match: RegExpExecArray | null, date: Date) => {
    if (match) found.push({ at: match.index, date });
  };
  add(/\bhoje\b/.exec(text), now);
  const after = /\bdepois de amanha\b/.exec(text);
  add(after ?? /\bamanha\b/.exec(text), addDays(now, after ? 2 : 1));
  const isNext = /\b(que vem|proxim[oa])\b/.test(text);
  WEEKDAYS.forEach((pattern, weekday) => {
    const ahead = (weekday - now.getDay() + 7) % 7;
    add(pattern.exec(text), addDays(now, ahead === 0 && isNext ? 7 : ahead));
  });
  const weekend = /\b(fim de semana|final de semana|fds)\b/.exec(text);
  if (now.getDay() !== 0) add(weekend, addDays(now, 6 - now.getDay()));
  add(weekend, addDays(now, (7 - now.getDay()) % 7));
  return found
    .sort((a, b) => a.at - b.at || a.date.getTime() - b.date.getTime())
    .map((f) => f.date);
}

export const sportIn = (text: string) =>
  SPORT_WORDS.map(([sport, pattern]) => ({ sport, at: text.search(pattern) }))
    .filter(({ at }) => at >= 0)
    // "Troque a corrida por bike": the sport wanted is the last one.
    .sort((a, b) => b.at - a.at)[0]?.sport;

/** Date of a race: "em 8 semanas", "daqui a dois meses", "dia 12/04". */
export function raceDateIn(text: string, now: Date): Date | null {
  const numbers = NUMBERS.join('|');
  const span = new RegExp(`\\b(\\d{1,3}|uma|duas|${numbers})\\s+(dia|semana|mes)`).exec(text);
  if (span) {
    const word = span[1].replace('uma', 'um').replace('duas', 'dois');
    const amount = /\d/.test(word) ? Number(word) : NUMBERS.indexOf(word) + 1;
    if (span[2] === 'mes') return addMonths(now, amount);
    return addDays(now, amount * (span[2] === 'semana' ? 7 : 1));
  }
  const written = /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/.exec(text);
  if (!written) return null;
  const [day, month] = [Number(written[1]), Number(written[2])];
  const date = new Date(written[3] ? Number(written[3]) : now.getFullYear(), month - 1, day);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  if (!written[3] && date < now) date.setFullYear(date.getFullYear() + 1);
  return date;
}

const RACE = /\b(prova|competic\w*|competir|campeonato|maratona|meia maratona)\b/;

const INTENTS: [CoachIntent, RegExp][] = [
  [
    'tired',
    /\b(cansad\w*|exaust\w*|esgotad\w*|acabad[oa]|moid[oa]|fadiga|sem energia|dormi (mal|pouco))\b/,
  ],
  ['swap', /\b(troc\w*|troqu\w*|substitu\w*|em vez d|no lugar d|mud(a|e|ar)\b)/],
  [
    'rest',
    /\b(descans(o|ar|e)|folga|de folga|dia livre|(nao (posso|consigo|vou|da para)) treinar|viaj\w*)\b/,
  ],
  ['harder', /\b(mais (fort\w*|intens\w*|pesad\w*|puxad\w*|dificil)|intensific\w*)\b/],
  ['short', /\b\d{2,3} ?min(utos)?\b/],
  ['lighter', /\b(mais (lev\w*|tranquil\w*|facil)|alivi\w*|diminu\w*|menos intens\w*)\b/],
];

/** Finds what the person wants. "Não estou cansado" and "sem dor" do not count. */
export function intentOf(message: string, now = new Date()): CoachIntent {
  if (dangerIn(message)) return 'emergency';
  const text = plain(message)
    .replace(
      /\bnao (estou|to|tenho|sinto) (mais |tao |muito |nenhuma )?(cansad\w*|dor(es)?)\b/g,
      '',
    )
    .replace(/\bsem dor(es)?\b/g, '');
  if (hurts(message)) return 'pain';
  if (INTENTS[0][1].test(text)) return INTENTS[0][0];
  if (RACE.test(text) && raceDateIn(text, now)) return 'race';
  const intent = INTENTS.slice(1).find(([, pattern]) => pattern.test(text));
  if (intent) return intent[0];
  if (RACE.test(text)) return 'race';
  return /\b(agua|hidrat\w*|sono|dormir|beber)\b/.test(text) ? 'advice' : 'unknown';
}

/* ---------- Changing the plan ---------- */

const MAX_HARD_MINUTES = 75;
const NAMES = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

function nameOf(date: Date, now: Date) {
  const ahead = differenceInCalendarDays(date, now);
  if (ahead === 0) return 'hoje';
  return ahead === 1 ? 'amanhã' : NAMES[date.getDay()];
}
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** A copy of the days that keeps the rules: locked and past days never change. */
class Draft {
  readonly workouts: (PlannedWorkout | null)[];

  constructor(private readonly ctx: CoachContext) {
    this.workouts = ctx.days.map((day) => day.workout);
  }

  indexOf(date: Date) {
    return this.ctx.days.findIndex((day) => isSameDay(new Date(day.date), date));
  }
  get today() {
    return this.indexOf(this.ctx.now);
  }
  canChange(i: number) {
    const day = this.ctx.days[i];
    return Boolean(day) && i >= this.today && !day.locked && day.status !== 'done';
  }
  isHardNear(i: number, except = -1) {
    return [i - 1, i + 1].some((n) => n !== except && isHard(this.workouts[n] ?? null));
  }
  /** True when the days around `i` keep at least one day of rest. */
  hasRestNear(i: number) {
    const start = Math.max(0, Math.min(i - 3, this.workouts.length - 7));
    return this.workouts.slice(start, start + 7).some((workout) => workout === null);
  }
  /** A strong day next to another one loses a zone. False when that day cannot change. */
  easeNeighbours(i: number, why: string) {
    return [i - 1, i + 1].every((n) => {
      const workout = this.workouts[n];
      if (!workout || !isHard(workout)) return true;
      if (!this.canChange(n)) return false;
      this.workouts[n] = { ...workout, zone: HARD_ZONE - 1, why };
      return true;
    });
  }

  change(): PlanChange | null {
    const { days, now } = this.ctx;
    const changed = days.flatMap(({ date, workout }, i) =>
      JSON.stringify(workout) === JSON.stringify(this.workouts[i])
        ? []
        : [{ date, before: workout, after: this.workouts[i] }],
    );
    if (changed.length === 0) return null;
    const week = (workouts: (PlannedWorkout | null)[]) =>
      workouts
        .filter((_, i) => {
          const ahead = differenceInCalendarDays(new Date(days[i].date), now);
          return ahead >= 0 && ahead < 7;
        })
        .reduce((sum, workout) => sum + minutesOf(workout), 0);
    return {
      days: changed,
      minutes: { before: week(days.map((d) => d.workout)), after: week(this.workouts) },
    };
  }
}

/* ---------- The rules every change must keep, whoever proposed it ---------- */

/** What somebody wants a day to be. The session itself always comes from the library. */
export interface DayEdit {
  day: Date;
  /** Null for a day of rest. */
  session: { sport: SportId; kind: SessionKind; minutes: number } | null;
  why: string;
}
const WEEK = 7;
const MAX_MINUTES = 150;
const LOAD_LIMIT = 1.1;
const isRest = (workout: PlannedWorkout | null) => workout === null;

/** The first rule that `after` breaks and `before` did not, or null. */
export function brokenRule(ctx: CoachContext, change: PlanChange): string | null {
  const draft = new Draft(ctx);
  const before = [...draft.workouts];
  const after = [...before];
  const touched: number[] = [];
  for (const { date, after: workout } of change.days) {
    const i = draft.indexOf(new Date(date));
    if (!draft.canChange(i)) return 'Só mudam dias de hoje em diante, não feitos e não travados.';
    after[i] = workout;
    touched.push(i);
  }
  for (const i of touched) {
    const clash = [i - 1, i + 1].some((n) => isHard(after[i]) && isHard(after[n] ?? null));
    if (clash) return 'Dois dias fortes (zona 4 ou mais) não podem ser seguidos.';
    if (isHard(after[i]) && minutesOf(after[i]) > 95) return 'Treino forte longo demais.';
  }
  const { recovery } = ctx.input;
  if (recovery !== undefined && recovery <= 33 && isHard(after[draft.today] ?? null)) {
    if (!isHard(before[draft.today])) return 'Hoje a recuperação está baixa: nada forte.';
  }
  for (let start = 0; start + WEEK <= after.length; start++) {
    const week = [start, start + WEEK] as const;
    if (before.slice(...week).some(isRest) && !after.slice(...week).some(isRest)) {
      return 'Cada 7 dias seguidos precisam de ao menos 1 dia de descanso.';
    }
    // A race makes the whole plan again, with its own limit over the last four weeks.
    if (change.goal || start < draft.today) continue;
    const total = (list: typeof after) =>
      list.slice(...week).reduce((sum, workout) => sum + minutesOf(workout), 0);
    // Against the plan as it was made: ten changes of 10% are not 10%.
    const limit = total(ctx.original ?? before) * LOAD_LIMIT;
    if (total(after) > total(before) && total(after) > limit) {
      return 'A carga de 7 dias não pode subir mais de 10%.';
    }
  }
  return null;
}

/** Turns wishes into a change of the plan, or says which rule they break. */
export function propose(
  ctx: CoachContext,
  edits: DayEdit[],
): { change: PlanChange | null } | { broken: string } {
  const draft = new Draft(ctx);
  for (const { day, session: wanted, why } of edits) {
    const i = draft.indexOf(day);
    if (!draft.canChange(i)) {
      return { broken: 'Só mudam dias de hoje em diante, não feitos e não travados.' };
    }
    if (!wanted) {
      draft.workouts[i] = null;
      continue;
    }
    const { sport, kind, minutes } = wanted;
    const limit = kind === 'hard' || kind === 'fast' ? MAX_HARD_MINUTES : MAX_MINUTES;
    draft.workouts[i] = session(sport, kind, { why, minutes: Math.min(limit, minutes) });
  }
  const change = draft.change();
  const broken = change && brokenRule(ctx, change);
  return broken ? { broken } : { change };
}

type Answer = Pick<CoachReply, 'text' | 'change'>;
const say = (text: string): Answer => ({ text, change: null });

export const COACH_EXAMPLES = [
  'Estou cansado hoje',
  'Troque o treino de quinta por bike',
  'Sábado quero descanso',
  'Deixe terça mais forte',
  'Tenho uma prova em 8 semanas',
];

const blocked = (date: Date, ctx: CoachContext, draft: Draft): Answer | null => {
  const i = draft.indexOf(date);
  if (draft.canChange(i)) return null;
  const name = capital(nameOf(date, ctx.now));
  if (i < 0) return say('Consigo mudar os próximos 14 dias. Escolha um dia mais perto.');
  return ctx.days[i].status === 'done'
    ? say(`${name} já está feito. Quer mudar outro dia?`)
    : say(`${name} está com o treino travado. Destrave no plano e me chame de novo.`);
};

function tired(ctx: CoachContext, text: string): Answer {
  const draft = new Draft(ctx);
  let date = daysIn(text, ctx.now)[0] ?? ctx.now;
  let intro = 'Obrigado por avisar.';
  if (isSameDay(date, ctx.now) && ctx.days[draft.today]?.status === 'done') {
    date = addDays(ctx.now, 1);
    intro = 'O treino de hoje já foi, então cuidei de amanhã.';
  }
  const stop = blocked(date, ctx, draft);
  if (stop) return stop;
  const i = draft.indexOf(date);
  const workout = draft.workouts[i];
  const name = nameOf(date, ctx.now);
  if (!workout) return say(`${capital(name)} já é descanso no plano. Aproveite e durma cedo.`);
  if (workout.zone === 1) {
    draft.workouts[i] = null;
    return {
      text: `${intro} ${capital(name)} já era leve, então sugiro descanso.`,
      change: draft.change(),
    };
  }
  const why = 'Você falou em cansaço. Dia de soltar o corpo.';
  draft.workouts[i] = session(workout.sport, 'mobility', { why });
  if (!isHard(workout)) {
    return {
      text: `${intro} Sugiro trocar o treino de ${name} por mobilidade. O resto da semana continua igual.`,
      change: draft.change(),
    };
  }
  // The strong session takes the place of a lighter one, away from other strong days.
  const target = [i + 2, i + 3, i + 4, i + 5].find(
    (n) =>
      draft.canChange(n) &&
      draft.workouts[n] !== null &&
      !isHard(draft.workouts[n]) &&
      !draft.isHardNear(n),
  );
  if (target === undefined) {
    return {
      text: `${intro} Sugiro trocar o treino forte de ${name} por mobilidade. Nesta semana não vale a pena repor.`,
      change: draft.change(),
    };
  }
  draft.workouts[target] = {
    ...workout,
    why: 'Treino forte que saiu do seu dia de cansaço.',
  };
  const later = nameOf(new Date(ctx.days[target].date), ctx.now);
  return {
    text: `${intro} ${capital(name)} ficaria só com mobilidade, e o treino forte iria para ${later}, quando você deve estar melhor.`,
    change: draft.change(),
  };
}

function pain(ctx: CoachContext): Answer {
  const draft = new Draft(ctx);
  const why = 'Pausa para o corpo se recuperar.';
  [draft.today, draft.today + 1].forEach((i, n) => {
    const workout = draft.workouts[i];
    if (!workout || !draft.canChange(i)) return;
    draft.workouts[i] = n === 0 ? null : session(workout.sport, 'mobility', { why, minutes: 20 });
  });
  const care = 'Se não melhorar em alguns dias, procure um médico ou fisioterapeuta.';
  const change = draft.change();
  return change
    ? { text: `Sinto muito. Melhor parar agora do que perder semanas depois. ${care}`, change }
    : say(`Sinto muito. Hoje e amanhã já não têm treino para tirar. ${care}`);
}

function rest(ctx: CoachContext, text: string): Answer {
  const draft = new Draft(ctx);
  const named = daysIn(text, ctx.now);
  const dates = named.length > 0 ? named : [ctx.now];
  const stop = dates.map((date) => blocked(date, ctx, draft)).find(Boolean);
  if (stop) return stop;
  const free = dates.map((date) => draft.indexOf(date));
  const names = dates.map((date) => nameOf(date, ctx.now)).join(' e ');
  if (free.every((i) => draft.workouts[i] === null)) {
    const already = `${capital(names)} ${free.length > 1 ? 'já são' : 'já é'} descanso no plano`;
    const before = free[0] - 1;
    const workout = draft.workouts[before];
    if (!workout || workout.zone < 2 || !draft.canChange(before)) {
      return say(`${already}. Nada a mudar.`);
    }
    const why = 'Mais leve, para o descanso render mais.';
    draft.workouts[before] = { ...workout, zone: workout.zone - 1, why };
    const eased = nameOf(new Date(ctx.days[before].date), ctx.now);
    return {
      text: `${already}. Se quiser descansar mais, posso baixar uma zona no treino de ${eased}.`,
      change: draft.change(),
    };
  }
  const moved: string[] = [];
  free.forEach((i) => {
    const workout = draft.workouts[i];
    draft.workouts[i] = null;
    // Long and strong sessions matter most, so they look for a free day nearby.
    if (!workout || !['hard', 'long'].includes(kindOf(workout))) return;
    const target = [i + 1, i - 1, i + 2, i - 2].find(
      (n) =>
        !free.includes(n) &&
        draft.canChange(n) &&
        draft.workouts[n] === null &&
        !(isHard(workout) && draft.isHardNear(n)),
    );
    if (target === undefined) return;
    draft.workouts[target] = workout;
    moved.push(`${workout.title} vai para ${nameOf(new Date(ctx.days[target].date), ctx.now)}`);
  });
  const ending =
    moved.length > 0 ? `${moved.join(' e ')}.` : 'A semana fica um pouco mais leve, sem problema.';
  return { text: `Proposta: ${names} de descanso. ${ending}`, change: draft.change() };
}

function harder(ctx: CoachContext, text: string): Answer {
  const draft = new Draft(ctx);
  const date = daysIn(text, ctx.now)[0] ?? ctx.now;
  const stop = blocked(date, ctx, draft);
  if (stop) return stop;
  const i = draft.indexOf(date);
  const name = nameOf(date, ctx.now);
  const { recovery, sports: mine } = ctx.input;
  if (i === draft.today && recovery !== undefined && recovery <= 33) {
    return say(
      `Hoje não. Sua recuperação está em ${recovery}%, e forçar agora atrasa você. Posso deixar outro dia mais forte.`,
    );
  }
  const workout = draft.workouts[i];
  const why = 'Você pediu um dia mais forte.';
  if (workout && isHard(workout)) {
    if (workout.zone >= 5)
      return say(`${capital(name)} já está no máximo. Mais do que isso é risco.`);
    if (ctx.input.level === 'advanced') {
      draft.workouts[i] = { ...workout, zone: 5, why };
    } else if (minutesOf(workout) <= MAX_HARD_MINUTES - 10) {
      const blocks = workout.blocks.map((block) =>
        block.phase === 'main' ? { ...block, minutes: block.minutes + 10 } : block,
      );
      draft.workouts[i] = { ...workout, blocks, why };
      return {
        text: `${capital(name)} já é um dia forte, na zona ${workout.zone}. Posso aumentar o bloco principal em 10 min, sem subir a zona.`,
        change: draft.change(),
      };
    } else {
      return say(`${capital(name)} já é forte e longo. É o suficiente para evoluir.`);
    }
  } else {
    const minutes = Math.min(60, Math.max(45, minutesOf(workout)));
    draft.workouts[i] = session(workout?.zone === 1 || !workout ? mine[0] : workout.sport, 'hard', {
      why,
      minutes,
    });
  }
  if (!draft.hasRestNear(i)) {
    return say(
      `${capital(name)} é seu único descanso da semana, e ele faz parte do treino. Escolha outro dia.`,
    );
  }
  if (!draft.easeNeighbours(i, 'Mais leve, para não ter dois dias fortes seguidos.')) {
    return say(`Não dá: o dia ao lado já é forte, e dois seguidos aumentam o risco de lesão.`);
  }
  const change = draft.change();
  const eased = change && change.days.length > 1;
  return {
    text: `Proposta: ${name} mais forte.${eased ? ' O dia ao lado fica mais leve, para não ter dois fortes seguidos.' : ''}`,
    change,
  };
}

function lighter(ctx: CoachContext, text: string): Answer {
  const draft = new Draft(ctx);
  const date = daysIn(text, ctx.now)[0] ?? ctx.now;
  const stop = blocked(date, ctx, draft);
  if (stop) return stop;
  const i = draft.indexOf(date);
  const name = nameOf(date, ctx.now);
  const workout = draft.workouts[i];
  if (!workout) return say(`${capital(name)} já é descanso no plano.`);
  const why = 'Você pediu um dia mais leve.';
  draft.workouts[i] =
    workout.zone <= 2
      ? session(workout.sport, 'mobility', { why })
      : session(workout.sport, 'easy', { why, minutes: Math.min(45, minutesOf(workout)) });
  return { text: `Proposta: ${name} mais leve.`, change: draft.change() };
}

/** "Hoje só tenho 30 min": the same session, in the time there is. */
function short(ctx: CoachContext, text: string): Answer {
  const draft = new Draft(ctx);
  const date = daysIn(text, ctx.now)[0] ?? ctx.now;
  const stop = blocked(date, ctx, draft);
  if (stop) return stop;
  const i = draft.indexOf(date);
  const name = nameOf(date, ctx.now);
  const workout = draft.workouts[i];
  const asked = Number(/(\d{2,3}) ?min/.exec(text)?.[1] ?? 30);
  const minutes = Math.min(MAX_HARD_MINUTES, Math.max(20, asked));
  if (!workout)
    return say(`${capital(name)} é descanso no plano. Se quiser se mexer, caminhe leve.`);
  if (minutesOf(workout) <= minutes) {
    return say(`O treino de ${name} já cabe em ${minutes} min. Pode ir.`);
  }
  const kind = kindOf(workout);
  const next = session(workout.sport, kind === 'long' ? 'easy' : kind, {
    why: 'Você pediu um treino que coubesse no seu tempo.',
    minutes,
  });
  draft.workouts[i] = { ...next, zone: workout.zone };
  return {
    text: `Proposta: ${name} em ${minutesOf(next)} min, com o mesmo objetivo.`,
    change: draft.change(),
  };
}

function swap(ctx: CoachContext, text: string): Answer {
  const draft = new Draft(ctx);
  const named = daysIn(text, ctx.now);
  const wanted = sportIn(text);
  const dates = named.length > 0 ? named : [ctx.now];
  const stop = dates.map((date) => blocked(date, ctx, draft)).find(Boolean);
  if (stop) return stop;
  const [i, other] = dates.map((date) => draft.indexOf(date));
  const name = nameOf(dates[0], ctx.now);

  if (other !== undefined && !wanted) {
    const [a, b] = [draft.workouts[i], draft.workouts[other]];
    draft.workouts[i] = b;
    draft.workouts[other] = a;
    const clash = [i, other].some((n) => isHard(draft.workouts[n]) && draft.isHardNear(n));
    if (clash)
      return say('Essa troca deixaria dois dias fortes seguidos. Tente outro par de dias.');
    const change = draft.change();
    if (!change) return say('Os dois dias já são iguais no plano.');
    return { text: `Proposta: trocar ${name} com ${nameOf(dates[1], ctx.now)}.`, change };
  }

  const workout = draft.workouts[i];
  const sport =
    wanted ??
    ctx.input.sports.find((id) => id !== workout?.sport) ??
    (workout ? 'yoga' : undefined);
  if (!sport) return say('Por qual esporte? Por exemplo: "Troque o treino de quinta por bike".');
  if (workout?.sport === sport) {
    return say(`O treino de ${name} já é de ${sportInText(sport)}. Quer trocar por outro esporte?`);
  }
  const why = workout
    ? `Troca que você pediu, com a mesma intensidade de ${sportInText(workout.sport)}.`
    : 'Treino que você pediu, leve para caber na semana.';
  const kind = workout ? kindOf(workout) : 'easy';
  draft.workouts[i] = session(sport, kind === 'mobility' ? 'easy' : kind, {
    why,
    minutes: workout ? minutesOf(workout) : undefined,
  });
  const next = draft.workouts[i];
  // An eased session keeps the zone recovery gave it.
  if (workout && next && kind !== 'mobility') draft.workouts[i] = { ...next, zone: workout.zone };
  if (!draft.hasRestNear(i)) {
    return say(
      `${capital(name)} é seu único descanso da semana. Escolha um dia que já tenha treino.`,
    );
  }
  return {
    text: `Proposta: ${name} vira ${sportInText(sport)}${workout ? ', com carga parecida' : ''}.`,
    change: draft.change(),
  };
}

/** The whole plan again, now towards a race. */
export function raceChange(ctx: CoachContext, date: Date): PlanChange | null {
  const { now, input } = ctx;
  const draft = new Draft(ctx);
  const from = draft.today;
  const next = generatePlan(
    { ...input, goal: 'race', race: { date, sport: input.sports[0] } },
    now,
    now,
    ctx.days.length - from,
  );
  next.forEach((day, n) => {
    if (draft.canChange(from + n)) draft.workouts[from + n] = day.workout;
  });
  const change = draft.change();
  return change && { ...change, goal: { kind: 'race', date: date.toISOString() } };
}

function race(ctx: CoachContext, text: string): Answer {
  const { now, input, raceName } = ctx;
  const date = raceDateIn(text, now);
  if (!date) {
    if (!input.race) return say('Quando é a prova? Por exemplo: "Tenho uma prova em 8 semanas".');
    const days = differenceInCalendarDays(input.race.date, now);
    const left = days <= 0 ? 'é hoje' : days === 1 ? 'é amanhã' : `é em ${days} dias`;
    return say(
      `${raceName ?? 'Sua prova'} ${left}. O plano já considera isso: nas duas últimas semanas o volume cai, para você chegar com energia.`,
    );
  }
  const ahead = differenceInCalendarDays(date, now);
  if (ahead < 3 || ahead > 365) {
    return say('Consigo planejar provas entre 3 dias e 1 ano a partir de hoje.');
  }
  const change = raceChange(ctx, date);
  const old = input.race
    ? ` Ao aplicar, ela substitui ${raceName ?? 'sua prova atual'} como objetivo.`
    : '';
  return {
    text: `Prova em ${formatDay(date)}.${old} O novo plano: o volume sobe aos poucos e cai nas duas últimas semanas.`,
    change,
  };
}

const ANSWERS: Record<CoachIntent, (ctx: CoachContext, text: string) => Answer> = {
  tired,
  pain,
  rest,
  harder,
  lighter,
  short,
  swap,
  race,
  emergency: (_, text) => say(DANGER_TEXT[dangerIn(text) ?? 'emergency']),
  advice: () =>
    say(
      'Beba cerca de 35 ml por kg de peso por dia, mais 500 a 750 ml por hora de treino. E tente dormir 8 horas: é quando o treino vira resultado.',
    ),
  unknown: () =>
    say(
      `Ainda não entendi. Eu mudo dias, esportes, intensidade e prova. Tente assim: "${COACH_EXAMPLES[1]}" ou "${COACH_EXAMPLES[2]}". Se estiver passando mal, ligue 192.`,
    ),
};

/** Answers one message. Same message and same plan, same answer. */
export function coachReply(message: string, ctx: CoachContext): CoachReply {
  const intent = intentOf(message, ctx.now);
  const { text, change } = ANSWERS[intent](ctx, plain(message));
  const steps = change
    ? [
        ctx.input.recovery === undefined ? 'Olhando sua semana' : 'Lendo sua recuperação',
        'Calculando carga pelo seu nível',
        'Conferindo os dias de descanso',
      ]
    : ['Olhando sua semana'];
  return CoachReply.parse({ intent, text, steps, change });
}
