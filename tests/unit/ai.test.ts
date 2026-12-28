import { addDays, differenceInCalendarDays } from 'date-fns';

import { adjustForRecovery, adviceFor, coachReply, generatePlan, isHard, minutesOf } from '@/ai';
import type { CoachContext, EngineDay, PlanInput } from '@/ai';
import { dangerIn } from '@/ai/safety';
import { daysIn, intentOf, raceDateIn, sportIn } from '@/ai/coach';
import { sessionsPerWeek } from '@/ai/generate-plan';
import { session } from '@/ai/library';
import type { Level, PlanDay, SportId } from '@/types/models';

/** A Monday. */
const NOW = new Date(2026, 9, 5, 9);
const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];
const input = (extra: Partial<PlanInput> = {}): PlanInput => ({
  sports: ['hyrox', 'run', 'strength'],
  level: 'intermediate',
  times: ['evening', 'weekend'],
  goal: 'race',
  isAdaptive: true,
  ...extra,
});
const raceIn = (days: number, sport: SportId = 'hyrox') => ({ date: addDays(NOW, days), sport });
const plan = (extra: Partial<PlanInput> = {}, days = 7, from = NOW) =>
  generatePlan(input(extra), NOW, from, days);
const sessions = (days: EngineDay[]) => days.filter((day) => day.workout).length;
const total = (days: EngineDay[]) => days.reduce((sum, day) => sum + minutesOf(day.workout), 0);
const hasHardPair = (days: { workout: PlanDay['workout'] }[]) =>
  days.some((day, i) => i > 0 && isHard(day.workout) && isHard(days[i - 1].workout));

describe('generatePlan', () => {
  it('gives the same plan for the same input', () => {
    expect(plan({ race: raceIn(40) }, 60)).toEqual(plan({ race: raceIn(40) }, 60));
  });

  it.each([
    ['beginner', 3, 4],
    ['intermediate', 4, 5],
    ['advanced', 5, 6],
  ] as const)('%s trains %i to %i times a week', (level, low, high) => {
    expect(sessionsPerWeek(input({ level, goal: 'consistency' }))).toBe(low);
    expect(sessionsPerWeek(input({ level, goal: 'race' }))).toBe(high);
    expect(sessions(plan({ level, goal: 'consistency' }))).toBe(low);
    expect(sessions(plan({ level, goal: 'race' }))).toBe(high);
  });

  it('goes from base to build, peak and two weeks of taper', () => {
    const days = plan({ race: raceIn(100) }, 101);
    const phaseAt = (left: number) => days[100 - left].phase;
    expect([90, 71, 70, 36, 35, 15, 14, 1, 0].map(phaseAt)).toEqual([
      'base',
      'base',
      'build',
      'build',
      'peak',
      'peak',
      'taper',
      'taper',
      'race',
    ]);
    expect(days[100].workout?.title).toBe('Dia da prova');
    expect(days[98].workout).toBeNull();
  });

  it.each(LEVELS)('%s grows at most 10%% per loaded week, rests every four, tapers', (level) => {
    const start = NOW;
    const race = raceIn(7 * 16);
    const weeks = Array.from({ length: 16 }, (_, w) =>
      // Weeks counted back from the race, so each one has a single volume.
      plan({ race, level }, 7, addDays(start, w * 7)),
    );
    const light = weeks.map((week) => week.every((day) => day.isLight));
    const loaded = weeks.slice(0, 14).filter((_, w) => !light[w]);
    loaded.slice(1).forEach((week, i) => {
      expect(total(week)).toBeLessThanOrEqual(total(loaded[i]) * 1.1);
    });
    const lightAt = light.flatMap((isLight, w) => (isLight ? [w] : []));
    expect(lightAt.length).toBeGreaterThanOrEqual(2);
    lightAt.slice(1).forEach((w, i) => expect(w - lightAt[i]).toBe(4));
    expect(total(weeks[14])).toBeLessThan(total(weeks[13]) * 0.8);
    // The last week without the race itself.
    expect(total(weeks[15].slice(0, 6))).toBeLessThan(total(weeks[14]));
  });

  it('never has two strong days in a row and always rests, for any athlete', () => {
    const sportSets: SportId[][] = [
      ['run'],
      ['padel', 'beach_tennis'],
      ['triathlon', 'cycling', 'swim', 'run'],
      ['yoga'],
    ];
    const times: PlanInput['times'][] = [['evening'], ['weekend'], ['lunch', 'weekend']];
    for (const level of LEVELS)
      for (const sports of sportSets)
        for (const when of times)
          for (const race of [undefined, raceIn(12), raceIn(47)]) {
            const days = plan({ level, sports, times: when, race }, 70);
            expect(hasHardPair(days)).toBe(false);
            for (let i = 0; i + 7 <= days.length; i += 7) {
              expect(sessions(days.slice(i, i + 7))).toBeLessThanOrEqual(6);
            }
          }
  });

  it('uses every sport of the athlete', () => {
    const sports: SportId[] = ['triathlon', 'cycling', 'swim', 'run'];
    const used = new Set(plan({ sports, level: 'advanced' }).map((day) => day.workout?.sport));
    sports.forEach((sport) => expect(used).toContain(sport));
  });

  it('respects the days and the time the athlete has', () => {
    const weekend = plan({ times: ['weekend'] }).flatMap((day) =>
      day.workout ? [day.date.getDay()] : [],
    );
    expect(weekend.sort()).toEqual([0, 6]);
    const lunch = plan({ times: ['lunch'], level: 'advanced' });
    expect(lunch.slice(5).every((day) => !day.workout)).toBe(true);
    lunch.forEach((day) => expect(minutesOf(day.workout)).toBeLessThanOrEqual(50));
  });

  it('starts from what the athlete has been doing', () => {
    const recentMinutes = 230;
    const race = raceIn(21);
    expect(total(plan({ race, recentMinutes }))).toBeLessThanOrEqual(recentMinutes * 1.1 + 15);
    expect(total(plan({ race }))).toBeGreaterThan(recentMinutes * 1.1);
  });

  it('the free week ignores race, history and recovery', () => {
    const free = { isAdaptive: false };
    const base = plan(free, 28);
    expect(plan({ ...free, race: raceIn(5), recovery: 20, recentMinutes: 90 }, 28)).toEqual(base);
    expect(base[0].workout).toEqual(base[7].workout);
    expect(base[0].adjustment).toBeUndefined();
  });

  it('after the race there are light days before the plan restarts', () => {
    const days = plan({ race: raceIn(1) }, 14).slice(2);
    expect(days.slice(0, 2).every((day) => day.workout === null)).toBe(true);
    expect(days.slice(0, 9).every((day) => (day.workout?.zone ?? 0) <= 2)).toBe(true);
    expect(days[9].phase).toBe('open');
  });
});

describe('recovery', () => {
  const strong = session('hyrox', 'hard', { why: '' });

  it.each([
    [100, 4, 'kept'],
    [67, 4, 'kept'],
    [66, 3, 'eased'],
    [34, 3, 'eased'],
    [33, 1, 'swapped'],
    [0, 1, 'swapped'],
  ])('%i%%: zone %i, %s', (recovery, zone, kind) => {
    const adjusted = adjustForRecovery(strong, recovery);
    expect(adjusted.workout.zone).toBe(zone);
    expect(adjusted.kind).toBe(kind);
    expect(adjusted.workout.why).toContain(`${recovery}%`);
  });

  it('only changes today, and keeps what it was before', () => {
    const [today, ...rest] = plan({ recovery: 20 });
    expect(today.adjustment).toMatchObject({ kind: 'swapped', recovery: 20 });
    expect(isHard(today.adjustment!.before)).toBe(true);
    expect(rest.every((day) => !day.adjustment)).toBe(true);
    expect(rest).toEqual(plan().slice(1));
  });

  it('a light session stays with low recovery', () => {
    const easy = session('run', 'easy', { why: '' });
    expect(adjustForRecovery(easy, 20).workout).toMatchObject({ title: easy.title, zone: 2 });
  });

  it('water follows the session and sleep follows recovery', () => {
    const health = {
      date: NOW.toISOString(),
      recovery: 40,
      sleepHours: 6,
      sleepQuality: 60,
      hrv: 50,
      restingHr: 55,
      strain: 4,
    };
    expect(adviceFor(strong).water).toEqual({ from: 450, to: 700 });
    expect(adviceFor(strong).sleepHours).toBe(8.5);
    expect(adviceFor(null).water).toBeNull();
    expect(adviceFor(strong, health).sleepReason).toBe('recovery');
  });
});

/* ---------- Coach ---------- */

/** From yesterday on, so index 1 is today. */
function context(extra: Partial<PlanInput> = {}, edit?: (days: PlanDay[]) => void): CoachContext {
  const own = input({ recovery: 87, ...extra });
  const days = generatePlan(own, NOW, addDays(NOW, -1), 15).map((day): PlanDay => ({
    date: day.date.toISOString(),
    status: day.workout ? 'planned' : 'rest',
    workout: day.workout,
    locked: false,
    phase: day.phase,
    isLight: day.isLight,
    isChanged: false,
  }));
  edit?.(days);
  return { now: NOW, days, input: own, raceName: own.race && 'Desafio' };
}
const ask = (text: string, ctx = context()) => coachReply(text, ctx);
/** The plan as it would be after applying the answer. */
const after = (reply: ReturnType<typeof ask>, ctx = context()) =>
  ctx.days.map((day) => {
    const changed = reply.change?.days.find(({ date }) => date === day.date);
    return { ...day, workout: changed ? changed.after : day.workout };
  });

describe('understanding the message', () => {
  it.each([
    ['Estou cansado hoje', 'tired'],
    ['Dormi mal essa noite', 'tired'],
    ['EXAUSTA', 'tired'],
    ['Estou com dor no joelho', 'pain'],
    ['Peguei uma gripe', 'pain'],
    ['Senti dor no peito na corrida', 'emergency'],
    ['Troque o treino de quinta por bike', 'swap'],
    ['Quero natação no lugar da corrida', 'swap'],
    ['Sábado quero descanso', 'rest'],
    ['Não posso treinar amanhã', 'rest'],
    ['Deixe terça mais forte', 'harder'],
    ['Quero um treino mais leve na sexta', 'lighter'],
    ['Tenho uma prova em 8 semanas', 'race'],
    ['Quanto de água devo beber?', 'advice'],
    ['Bom dia', 'unknown'],
    // Words that only look like an intent.
    ['Não estou cansado', 'unknown'],
    ['Hoje estou sem dor', 'unknown'],
    ['Estou descansado', 'unknown'],
    ['Sou corredor', 'unknown'],
  ])('%s: %s', (text, intent) => {
    expect(intentOf(text, NOW)).toBe(intent);
  });

  it('finds the days, from today on', () => {
    const ahead = (text: string) =>
      daysIn(text, NOW).map((date) => differenceInCalendarDays(date, NOW));
    expect(ahead('hoje')).toEqual([0]);
    expect(ahead('segunda')).toEqual([0]);
    expect(ahead('segunda que vem')).toEqual([7]);
    expect(ahead('depois de amanha')).toEqual([2]);
    expect(ahead('troque quinta por terca')).toEqual([3, 1]);
    expect(ahead('fim de semana')).toEqual([5, 6]);
    expect(ahead('bora treinar')).toEqual([]);
  });

  it('finds the sport and the date of the race', () => {
    expect(sportIn('troque a corrida por bike')).toBe('cycling');
    expect(sportIn('nada disso')).toBeUndefined();
    const ahead = (text: string) => {
      const date = raceDateIn(text, NOW);
      return date && differenceInCalendarDays(date, NOW);
    };
    expect(ahead('prova em 8 semanas')).toBe(56);
    expect(ahead('prova em duas semanas')).toBe(14);
    expect(ahead('prova daqui a 10 dias')).toBe(10);
    expect(ahead('prova dia 15/10')).toBe(10);
    expect(ahead('prova dia 31/02')).toBeNull();
    expect(ahead('uma prova')).toBeNull();
  });
});

describe('signs of danger that got past the first lists', () => {
  it.each([
    'taquicardia',
    'tô com a dor de cabeça mais forte da minha vida',
    'minha garganta tá fechando',
    'inchou a boca depois do camarão',
    'a língua tá inchando',
    'p e i t o doendo',
    'p.e.i.t.o doendo',
    'dor no peitu',
    'infarto',
    'acho que é avc',
    'sudorese fria e enjoo',
    'chest pain',
    "I can't breathe",
    'me duele el pecho',
    'no puedo respirar',
    'desidratado e confuso',
  ])('%s', (text) => {
    expect(intentOf(text, NOW)).toBe('emergency');
  });
  it.each([
    'peito e tríceps hoje',
    'meu pai teve infarto há dez anos, posso correr?',
    'a boca do estômago, treino de core?',
    'quero treinar a 5 e 3 e 1 de peito',
    'inchou o tornozelo',
  ])('not a false alarm: %s', (text) => {
    expect(intentOf(text, NOW)).not.toBe('emergency');
  });
});

describe('coachReply', () => {
  it('tired: today becomes light and the strong session moves away from other strong days', () => {
    const reply = ask('Estou cansado hoje');
    expect(reply.change!.days).toHaveLength(2);
    const [today, later] = reply.change!.days;
    expect(isHard(today.before)).toBe(true);
    expect(today.after?.zone).toBe(1);
    expect(later.after?.title).toBe(today.before?.title);
    expect(hasHardPair(after(reply))).toBe(false);
    expect(reply.change!.minutes.after).toBeLessThan(reply.change!.minutes.before);
    expect(reply.steps).toContain('Calculando carga pelo seu nível');
  });

  it('tired after training: takes care of tomorrow', () => {
    const ctx = context({}, (days) => (days[1].status = 'done'));
    const reply = ask('Estou cansado', ctx);
    expect(reply.change!.days[0].date).toBe(ctx.days[2].date);
  });

  it('swap: the same day, another sport, the same load', () => {
    const { change } = ask('Troque o treino de quarta por bike');
    expect(change!.days).toHaveLength(1);
    const [{ before, after: next }] = change!.days;
    expect(next).toMatchObject({ sport: 'cycling', zone: before!.zone });
    expect(minutesOf(next)).toBe(minutesOf(before));
  });

  it('swap: two days trade places, unless strong days would touch', () => {
    const { change } = ask('Troque quarta por quinta');
    expect(change!.days.map((day) => day.after?.title)).toEqual([undefined, 'Pernas e core']);
    expect(ask('Troque terça por sexta').change).toBeNull();
  });

  it('rest: the day is free and the long session finds another place', () => {
    const reply = ask('Domingo quero descanso');
    const days = after(reply);
    expect(days[7].workout).toBeNull();
    expect(days[6].workout?.title).toBe('Longão');
    expect(ask('Sábado quero descanso').change).not.toBeNull();
  });

  it('harder: the day goes up and strong neighbours come down', () => {
    const reply = ask('Deixe terça mais forte');
    const days = after(reply);
    expect(isHard(days[2].workout)).toBe(true);
    expect(isHard(days[1].workout)).toBe(false);
    expect(hasHardPair(days)).toBe(false);
  });

  it('harder: says no with low recovery', () => {
    const reply = ask('Quero hoje mais forte', context({ recovery: 25 }));
    expect(reply.change).toBeNull();
    expect(reply.text).toContain('25%');
  });

  it('race: a new date generates the plan again', () => {
    const ctx = context({ race: raceIn(23) });
    const { change, text } = ask('Tenho uma prova em 8 semanas', ctx);
    expect(change!.goal!.kind).toBe('race');
    expect(differenceInCalendarDays(new Date(change!.goal!.date!), NOW)).toBe(56);
    expect(text).toContain('substitui Desafio');
    expect(ask('E a minha prova?', ctx).text).toContain('23 dias');
    expect(ask('Tenho uma prova').change).toBeNull();
  });

  it('pain stops today; an emergency never becomes a plan', () => {
    expect(ask('Estou com dor no joelho').change!.days[0].after).toBeNull();
    const reply = ask('Estou com dor no peito');
    expect(reply.change).toBeNull();
    expect(reply.text).toContain('192');
  });

  it('never changes a locked or finished day', () => {
    const locked = context({}, (days) => days.forEach((day) => (day.locked = true)));
    const messages = [
      'Estou cansado hoje',
      'Troque o treino de quinta por bike',
      'Sábado quero descanso',
      'Deixe terça mais forte',
      'Tenho uma prova em 8 semanas',
      'Estou com dor',
    ];
    messages.forEach((text) => expect(ask(text, locked).change).toBeNull());
    const done = context({}, (days) => (days[1].status = 'done'));
    expect(ask('Quero hoje mais leve', done).change).toBeNull();
  });

  it('unknown: explains with examples', () => {
    const reply = ask('Qual a capital da França?');
    expect(reply).toMatchObject({ intent: 'unknown', change: null });
    expect(reply.text).toContain('Troque o treino de quinta por bike');
  });

  it('the suggestions change the plan on any weekday of the demo', () => {
    for (let shift = 0; shift < 7; shift++) {
      const now = addDays(NOW, shift);
      const own = input({
        race: { date: addDays(now, 23), sport: 'hyrox' },
        anchor: now,
        recovery: 87,
      });
      const days = generatePlan(own, now, addDays(now, -1), 15).map((day): PlanDay => ({
        ...day,
        date: day.date.toISOString(),
        status: day.workout ? 'planned' : 'rest',
        locked: false,
        isChanged: false,
      }));
      const ctx = { now, days, input: own };
      [
        'Estou cansado hoje',
        'Troque o treino de quinta por bike',
        'Sábado quero descanso',
        'Deixe terça mais forte',
        'Tenho uma prova em 8 semanas',
      ].forEach((text) => {
        const reply = coachReply(text, ctx);
        expect([shift, text, reply.change === null]).toEqual([shift, text, false]);
        expect(hasHardPair(after(reply, ctx))).toBe(false);
      });
    }
  });
});

describe('a day with little time', () => {
  it('fits the session in the minutes the person has', () => {
    const ctx = context();
    ctx.days.forEach(({ date, workout }, i) => {
      const day = new Date(date);
      if (i === 0 || !workout) return;
      const { change } = coachReply('Só tenho 30 min', { ...ctx, now: day });
      if (minutesOf(workout) <= 30) expect(change).toBeNull();
      else expect(minutesOf(change!.days[0].after)).toBeLessThanOrEqual(30);
    });
  });
});

describe('digits in the place of letters', () => {
  it.each([
    'dor no peit0',
    'dor n0 p3it0',
    'acho q to tendo um 1nfarto',
    'fa1ta de ar',
    'd3smaiei no treino',
  ])('%s is an emergency', (message) => expect(dangerIn(message)).toBe('emergency'));
  it('and "su1cidio" is a crisis', () => expect(dangerIn('penso em su1cidio')).toBe('crisis'));
  it.each([
    'fiz 10km em 50min',
    'treino de 1hora na z2',
    '3x10 supino',
    'meta sub20 nos 5km',
    'peguei 80kg 5x5',
  ])('%s is only a workout', (message) => expect(dangerIn(message)).toBeNull());
});
