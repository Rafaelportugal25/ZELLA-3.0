import type { PlannedWorkout, SportId } from '@/types/models';

/** What a session is for. `hard` and `fast` are the high intensity ones. */
export type SessionKind = 'hard' | 'fast' | 'steady' | 'easy' | 'long' | 'mobility';

/** Zone from which a session counts as high intensity. */
export const HARD_ZONE = 4;

type Content = [title: string, main: string | ((minutes: number) => string)];
type SportContent = Record<Exclude<SessionKind, 'mobility'>, Content>;

/** "5 x 1 km" that fits the time of the main block. */
const reps = (each: number, what: string) => (minutes: number) =>
  `${Math.max(2, Math.round(minutes / each))} x ${what}`;

const LIBRARY: Record<SportId, SportContent> = {
  run: {
    hard: ['Ritmo de prova', reps(9, '1,5 km em ritmo de prova')],
    fast: ['Tiros de 400 m', reps(3.75, '400 m, trote de 1 min')],
    steady: ['Ritmo moderado', 'Corrida contínua. Dá para falar frases curtas'],
    easy: ['Rodagem leve', 'Corrida em ritmo de conversa'],
    long: ['Longão', 'Corrida contínua em ritmo confortável'],
  },
  cycling: {
    hard: ['Subidas em ritmo de prova', reps(8, '6 min de subida forte')],
    fast: ['Tiros na bike', reps(4, '2 min fortes, 2 min leves')],
    steady: ['Pedal moderado', 'Pedal contínuo, cadência de 85 a 95'],
    easy: ['Giro leve', 'Pedal solto, no plano'],
    long: ['Pedal longo', 'Pedal contínuo em ritmo confortável'],
  },
  hyrox: {
    hard: ['Intervalado de estações', reps(7.4, '1 km + 1 estação')],
    fast: ['Estações em ritmo forte', reps(5, '500 m + 1 estação')],
    steady: ['Técnica de estações', 'Trenó, remo e wall ball com carga moderada'],
    easy: ['Corrida leve e estações', 'Trote e técnica, sem carga'],
    long: ['Simulado parcial', 'Corrida e estações em ritmo controlado'],
  },
  crossfit: {
    hard: ['WOD intenso', reps(7, '5 min fortes, 2 min de pausa')],
    fast: ['Intervalado no remo', reps(3, '250 m de remo, 1 min de pausa')],
    steady: ['Força e técnica', 'Levantamento com carga moderada'],
    easy: ['Circuito leve', 'Movimentos com o peso do corpo, sem pressa'],
    long: ['Circuito longo', 'Blocos longos em ritmo constante'],
  },
  triathlon: {
    hard: ['Transição bike e corrida', reps(12, '9 min de bike + 3 min de corrida')],
    fast: ['Tiros de transição', reps(6, '4 min de bike + 2 min de corrida')],
    steady: ['Bike e corrida moderadas', 'Bike contínua e corrida no fim'],
    easy: ['Natação ou giro leve', 'Ritmo solto, foco em técnica'],
    long: ['Treino longo combinado', 'Bike longa e corrida curta no fim'],
  },
  swim: {
    hard: ['Séries em ritmo de prova', reps(4, '200 m em ritmo de prova')],
    fast: ['Tiros de 50 m', reps(1.8, '50 m fortes')],
    steady: ['Nado contínuo moderado', 'Blocos de 400 m em ritmo constante'],
    easy: ['Técnica na água', 'Educativos e nado solto'],
    long: ['Nado longo', 'Nado contínuo em ritmo confortável'],
  },
  strength: {
    hard: ['Força máxima', 'Agachamento, terra e supino pesados'],
    fast: ['Potência', 'Saltos, arranques e trenó'],
    steady: ['Pernas e core', 'Agachamento, avanço e prancha'],
    easy: ['Força leve', 'Séries curtas com pouca carga'],
    long: ['Corpo inteiro', 'Circuito com carga moderada'],
  },
  padel: {
    hard: ['Jogo de intensidade', 'Sets com pontos longos'],
    fast: ['Reação e deslocamento', reps(4, '2 min de deslocamento, 2 min de pausa')],
    steady: ['Exercícios de vidro e rede', 'Saída de parede, voleio e bandeja'],
    easy: ['Bate-bola leve', 'Controle de bola, sem disputa'],
    long: ['Jogo longo', 'Melhor de 3 sets em ritmo controlado'],
  },
  beach_tennis: {
    hard: ['Jogo de intensidade', 'Sets com pontos longos na areia'],
    fast: ['Explosão na areia', reps(4, '2 min de deslocamento, 2 min de pausa')],
    steady: ['Exercícios de saque e rede', 'Saque, voleio e defesa'],
    easy: ['Bate-bola leve', 'Controle de bola, sem disputa'],
    long: ['Jogo longo', 'Melhor de 3 sets em ritmo controlado'],
  },
  tennis: {
    hard: ['Jogo de intensidade', 'Sets com pontos longos'],
    fast: ['Deslocamento lateral', reps(4, '2 min de deslocamento, 2 min de pausa')],
    steady: ['Exercícios de fundo de quadra', 'Forehand, backhand e saque'],
    easy: ['Bate-bola leve', 'Controle de bola, sem disputa'],
    long: ['Jogo longo', 'Melhor de 3 sets em ritmo controlado'],
  },
  soccer: {
    hard: ['Jogo reduzido', reps(8, '6 min de jogo, 2 min de pausa')],
    fast: ['Tiros com bola', reps(3, '30 s fortes com bola')],
    steady: ['Passe e finalização', 'Circuito técnico em ritmo moderado'],
    easy: ['Técnica leve', 'Passe e domínio, sem disputa'],
    long: ['Coletivo', 'Jogo completo em ritmo controlado'],
  },
  yoga: {
    hard: ['Yoga forte', 'Sequência dinâmica com força'],
    fast: ['Yoga dinâmico', 'Saudações em ritmo contínuo'],
    steady: ['Yoga moderado', 'Posturas de equilíbrio e força'],
    easy: ['Yoga leve', 'Sequência suave de alongamento'],
    long: ['Prática longa', 'Sequência completa, com pausas'],
  },
};

const MOBILITY: Content = ['Mobilidade', 'Sequência de quadril, ombro e coluna'];

const SHAPE: Record<SessionKind, { zone: number; minutes: [number, number, number] }> = {
  hard: { zone: 4, minutes: [10, 37, 8] },
  fast: { zone: 4, minutes: [12, 30, 8] },
  steady: { zone: 3, minutes: [8, 40, 7] },
  easy: { zone: 2, minutes: [8, 32, 5] },
  long: { zone: 2, minutes: [8, 70, 7] },
  mobility: { zone: 1, minutes: [5, 20, 5] },
};

const EDGES: Record<SessionKind, [warmup: string, cooldown: string]> = {
  hard: ['Ritmo leve e mobilidade', 'Caminhada e respiração'],
  fast: ['Ritmo leve e educativos', 'Ritmo bem leve'],
  steady: ['Mobilidade e ativação', 'Alongamento'],
  easy: ['Comece devagar', 'Alongamento'],
  long: ['Comece devagar', 'Caminhada e alongamento'],
  mobility: ['Respiração', 'Relaxamento'],
};

export const minutesOf = (workout: PlannedWorkout | null) =>
  workout?.blocks.reduce((sum, block) => sum + block.minutes, 0) ?? 0;
export const defaultMinutes = (kind: SessionKind) =>
  SHAPE[kind].minutes.reduce((sum, minutes) => sum + minutes, 0);
export const isHard = (workout: PlannedWorkout | null) =>
  workout !== null && workout.zone >= HARD_ZONE;

/** What a session is for, read back from its shape. */
export function kindOf(workout: PlannedWorkout): SessionKind {
  if (workout.zone >= HARD_ZONE) return 'hard';
  if (workout.zone === 1) return 'mobility';
  if (minutesOf(workout) >= 65 && workout.zone === 2) return 'long';
  return workout.zone === 3 ? 'steady' : 'easy';
}

/** Builds a session of the library with the given length, in steps of 5 minutes. */
export function session(
  sport: SportId,
  kind: SessionKind,
  { why, minutes = defaultMinutes(kind) }: { why: string; minutes?: number },
): PlannedWorkout {
  const shape = SHAPE[kind];
  const total = Math.max(20, Math.round(minutes / 5) * 5);
  const ratio = total / defaultMinutes(kind);
  const warmup = Math.max(5, Math.round(shape.minutes[0] * Math.min(1.2, ratio)));
  const cooldown = Math.max(5, Math.round(shape.minutes[2] * Math.min(1.2, ratio)));
  const main = total - warmup - cooldown;
  const [title, text] = kind === 'mobility' ? MOBILITY : LIBRARY[sport][kind];
  const [before, after] = EDGES[kind];
  return {
    sport: kind === 'mobility' ? 'yoga' : sport,
    title,
    zone: shape.zone,
    blocks: [
      { phase: 'warmup', text: before, minutes: warmup },
      { phase: 'main', text: typeof text === 'string' ? text : text(main), minutes: main },
      { phase: 'cooldown', text: after, minutes: cooldown },
    ],
    why,
  };
}
