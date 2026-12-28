import { subMinutes } from 'date-fns';

import { at } from '@/lib/dates';
import { createRandom, type Random } from '@/lib/random';
import { suggestedTitle } from '@/lib/workout-form';
import type { Activity, NewActivity, SportId, User } from '@/types/models';

import { people } from './users';

type Metrics = Pick<
  Activity,
  | 'durationSec'
  | 'distanceKm'
  | 'steps'
  | 'elevationM'
  | 'avgHr'
  | 'maxHr'
  | 'calories'
  | 'sets'
  | 'volumeKg'
  | 'matches'
  | 'stations'
>;

const round = (value: number, decimals = 0) => Number(value.toFixed(decimals));

const TITLES: Record<SportId, string[]> = {
  run: [
    'Rodagem leve',
    'Longão',
    'Tiros de 400 m',
    'Progressivo',
    'Corrida na orla',
    'Ritmo de prova',
  ],
  cycling: ['Giro na reserva', 'Subida da Vista Chinesa', 'Pedal em grupo', 'Rolo em casa'],
  hyrox: ['Intervalado de estações', 'Trenó e corrida', 'Simulado parcial', 'Wall ball e remo'],
  crossfit: ['WOD do dia', 'Ginástico e barra', 'AMRAP de 20', 'Técnica de arranco'],
  triathlon: ['Transição bike e corrida', 'Treino combinado'],
  swim: ['Técnica e educativos', 'Séries de 100 m', 'Mar aberto', 'Resistência na piscina'],
  strength: ['Pernas', 'Costas e core', 'Superior', 'Força máxima'],
  padel: ['Rodízio de duplas', 'Jogo da semana'],
  beach_tennis: ['Areia cedo', 'Duplas mistas', 'Treino de saque'],
  tennis: ['Bate-bola no saibro', 'Set completo'],
  soccer: ['Society com a turma', 'Pelada de quinta'],
  yoga: ['Mobilidade', 'Alongamento e respiração'],
};

/** Steps in a minute, for the sports on foot. */
const CADENCE: Partial<Record<SportId, number>> = {
  run: 164,
  hyrox: 96,
  crossfit: 48,
  strength: 34,
  padel: 72,
  beach_tennis: 66,
  tennis: 74,
  soccer: 104,
};

export function metricsFor(sport: SportId, tenKSec: number, random: Random): Metrics {
  const metrics = measured(sport, tenKSec, random);
  const cadence = CADENCE[sport];
  return cadence
    ? { ...metrics, steps: Math.round((metrics.durationSec / 60) * cadence) }
    : metrics;
}

/** Metrics that agree with each other: distance, pace and time always match. */
function measured(sport: SportId, tenKSec: number, random: Random): Metrics {
  const effort = random.next();
  const avgHr = Math.round(128 + effort * 34);
  const heart = { avgHr, maxHr: avgHr + random.int(12, 24) };
  const tenKPace = tenKSec / 10;
  const kcal = (perHour: number, sec: number) => Math.round((perHour * sec) / 3600);

  switch (sport) {
    case 'run': {
      // Harder runs are shorter and faster, and never beat the 10 km record pace.
      const distanceKm = round(random.between(5, 8) + (1 - effort) * random.between(0, 9), 1);
      const durationSec = Math.round(distanceKm * tenKPace * (1.3 - effort * 0.22));
      return {
        ...heart,
        distanceKm,
        durationSec,
        elevationM: Math.round(distanceKm * random.between(3, 12)),
        calories: Math.round(distanceKm * 68),
      };
    }
    case 'cycling': {
      const distanceKm = round(random.between(24, 78), 1);
      const durationSec = Math.round((distanceKm / (24 + effort * 9)) * 3600);
      const elevationM = Math.round(distanceKm * random.between(5, 16));
      return { ...heart, distanceKm, durationSec, elevationM, calories: kcal(560, durationSec) };
    }
    case 'triathlon': {
      const distanceKm = round(random.between(28, 62), 1);
      const durationSec = Math.round((distanceKm / (20 + effort * 6)) * 3600);
      const elevationM = Math.round(distanceKm * random.between(3, 8));
      return { ...heart, distanceKm, durationSec, elevationM, calories: kcal(640, durationSec) };
    }
    case 'swim': {
      const distanceKm = round(random.between(1.2, 3.2), 1);
      const durationSec = Math.round(distanceKm * 10 * (130 - effort * 32));
      return { ...heart, distanceKm, durationSec, calories: kcal(520, durationSec) };
    }
    case 'hyrox': {
      const stations = random.int(4, 8);
      const distanceKm = stations;
      const durationSec = Math.round(
        distanceKm * tenKPace * 1.12 + stations * random.int(150, 230),
      );
      return { ...heart, stations, distanceKm, durationSec, calories: kcal(700, durationSec) };
    }
    case 'strength':
    case 'crossfit': {
      const sets = random.int(14, 26);
      const durationSec = sets * random.int(130, 170);
      const volumeKg = Math.round((sets * random.int(280, 520)) / 50) * 50;
      return { ...heart, sets, volumeKg, durationSec, calories: kcal(430, durationSec) };
    }
    case 'padel':
    case 'beach_tennis':
    case 'tennis': {
      const matches = random.int(1, 3);
      const sets = matches * random.int(2, 3);
      const durationSec = sets * random.int(960, 1260);
      return { ...heart, matches, sets, durationSec, calories: kcal(450, durationSec) };
    }
    case 'soccer': {
      const durationSec = random.int(50, 80) * 60;
      const distanceKm = round((durationSec / 3600) * random.between(5, 7), 1);
      return { ...heart, matches: 1, durationSec, distanceKm, calories: kcal(580, durationSec) };
    }
    case 'yoga': {
      const durationSec = random.int(30, 60) * 60;
      return { avgHr: 88, maxHr: 112, durationSec, calories: kcal(180, durationSec) };
    }
  }
}

const START_HOURS = { early: 6, lunch: 12, afternoon: 16, evening: 19, weekend: 7 } as const;

function activityFor(
  userId: string,
  day: number,
  now: Date,
  overrides: Partial<Activity> = {},
): Activity {
  const person = people.find((p) => p.id === userId)!;
  const random = createRandom(`activity:${userId}:${day}`);
  // The first sport is the main one.
  const sport =
    overrides.sport ?? (random.chance(0.55) ? person.sports[0] : random.pick(person.sports));
  return {
    id: `a_${userId.slice(2)}_${day}`,
    userId,
    sport,
    title: random.pick(TITLES[sport]),
    startedAt: at(
      now,
      -day,
      START_HOURS[random.pick(person.times)],
      random.int(0, 11) * 5,
    ).toISOString(),
    neighborhood: person.neighborhood,
    source: person.level === 'beginner' && random.chance(0.4) ? 'manual' : 'watch',
    visibility: 'public',
    ...metricsFor(sport, person.tenK, random),
    ...overrides,
  };
}

/** Days before today and hour of the workouts waiting on the watch. */
const ON_THE_WATCH = [
  [0, 6],
  [1, 12],
  [2, 6],
  [4, 12],
] as const;

/** Workouts the watch recorded and the person has not published. The same ones all day long. */
export function buildWatchWorkouts(user: User, now: Date): NewActivity[] {
  return ON_THE_WATCH.map(([daysAgo, hour], i) => {
    const day = at(now, -daysAgo, hour);
    const random = createRandom(`watch:${user.id}:${day.toDateString()}`);
    const sport = user.sports[i % user.sports.length];
    return {
      sport,
      // Watches name workouts by the time of the day.
      title: suggestedTitle(sport, day),
      startedAt: at(now, -daysAgo, hour, random.int(0, 11) * 5).toISOString(),
      neighborhood: user.neighborhood,
      source: 'watch' as const,
      visibility: 'public' as const,
      ...metricsFor(sport, 3300, random),
    };
  }).filter((w) => new Date(w.startedAt).getTime() + w.durationSec * 1000 <= now.getTime());
}

/** Gabriel trained on each of the last 12 days and rested on the 13th, so his streak is 12. */
const GABRIEL_STREAK = 12;
const GABRIEL_RACE_DAY = 30;

function gabrielActivities(now: Date): Activity[] {
  const out: Activity[] = [];
  const week: SportId[] = ['hyrox', 'run', 'strength', 'run', 'hyrox', 'yoga', 'run'];
  for (let day = 1; day <= 90; day++) {
    const inStreak = day <= GABRIEL_STREAK;
    const restDay = day === GABRIEL_STREAK + 1 || (!inStreak && (day % 7 === 2 || day % 7 === 5));
    const afterRace = day < GABRIEL_RACE_DAY && day >= GABRIEL_RACE_DAY - 3;
    if (day === 5) {
      out.push(
        activityFor('u_gabriel', day, now, {
          id: 'a_gabriel_pr_10k',
          sport: 'run',
          title: '10 km na orla, sem olhar o relógio',
          description: 'Olhei só no final. Valeu cada tiro das últimas semanas.',
          distanceKm: 10,
          durationSec: 2538,
          elevationM: 34,
          avgHr: 171,
          maxHr: 186,
          calories: 742,
          recordLabel: '10 km',
        }),
      );
    } else if (day === GABRIEL_RACE_DAY) {
      out.push(
        activityFor('u_gabriel', day, now, {
          sport: 'hyrox',
          title: 'Desafio Híbrido Niterói',
          startedAt: at(now, -day, 9).toISOString(),
          distanceKm: 8,
          stations: 8,
          durationSec: 4365,
          avgHr: 169,
          maxHr: 187,
          calories: 940,
          recordLabel: 'Hyrox',
          neighborhood: 'Niterói',
        }),
      );
    } else if (!restDay && !afterRace) {
      out.push(activityFor('u_gabriel', day, now, { sport: week[day % 7] }));
    }
  }
  return out;
}

/** Minutes since the end of the workout. */
const JUST_FINISHED: [userId: string, sport: SportId, minutes: number][] = [
  ['u_juliana', 'run', 25],
  ['u_andre', 'hyrox', 140],
];

export function buildActivities(now: Date): Activity[] {
  const out = gabrielActivities(now);
  const perWeek: Record<string, number> = { u_juliana: 4, u_ricardo: 6, u_lucas: 2.5 };
  for (const person of people) {
    if (person.id === 'u_gabriel') continue;
    const random = createRandom(`calendar:${person.id}`);
    const weekly = perWeek[person.id];
    // Personas get the full 90 days; everybody else only recent workouts.
    const days = weekly
      ? Array.from({ length: 90 }, (_, i) => i + 1).filter(() => random.chance(weekly / 7))
      : random.sample(
          Array.from({ length: 14 }, (_, i) => i + 1),
          2,
        );
    days.forEach((day) => out.push(activityFor(person.id, day, now)));
  }
  // Some friends have just finished, whatever the time of the day, so the feed opens with workouts.
  JUST_FINISHED.forEach(([userId, sport, minutes]) => {
    const activity = activityFor(userId, 0, now, { sport });
    const startedAt = subMinutes(now, minutes + activity.durationSec / 60).toISOString();
    out.push({ ...activity, startedAt });
  });
  return out.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}
