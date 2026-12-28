import { avatarPicks } from './photo-picks';
import { photoSeed } from './photos';
import { DEMO_IDS } from '@/config/routes';
import { at } from '@/lib/dates';
import { createRandom } from '@/lib/random';
import { XP } from '@/lib/scoring';
import type {
  CityId,
  Level,
  PersonalRecord,
  Recommendation,
  ResumeItem,
  SportId,
  TrainingTime,
  User,
} from '@/types/models';

interface Person {
  id: string;
  name: string;
  age: number;
  headline: string;
  bio: string;
  city: CityId;
  neighborhood: string;
  sports: SportId[];
  level: Level;
  times: TrainingTime[];
  /** Best 10 km, in seconds. The other running records are derived from it. */
  tenK: number;
  xp: number;
  connections: number;
  isPro?: boolean;
}

type Row = [
  id: string,
  name: string,
  age: number,
  place: `${CityId}:${string}`,
  sports: string,
  level: 1 | 2 | 3,
  times: string,
  tenK: number,
  xp: number,
  connections: number,
  headline: string,
  bio: string,
];

const LEVELS: Level[] = ['beginner', 'intermediate', 'advanced'];

// prettier-ignore
const rows: Row[] = [
  ['u_gabriel', 'Gabriel Moura', 33, 'rj:Barra da Tijuca', 'hyrox run strength', 2, 'evening weekend', 2538, 2780, 214, 'Hyrox · Analista financeiro · Barra da Tijuca', 'Planilha de dia, trenó de noite. Fundador do Rio Híbrido Club.'],
  ['u_juliana', 'Juliana Prado', 31, 'sp:Pinheiros', 'run yoga', 2, 'early weekend', 2905, 3420, 388, 'Corredora de clube · Publicitária · Pinheiros', 'Cinco provas por ano e café depois de cada longão.'],
  ['u_ricardo', 'Ricardo Vilela', 42, 'rj:Leblon', 'triathlon cycling swim run', 3, 'early lunch', 2395, 8150, 512, 'Triatleta · Advogado · Leblon', 'Vinte anos de provas. Agora com o histórico inteiro num lugar só.'],
  ['u_lucas', 'Lucas Teixeira', 24, 'rj:Tijuca', 'run', 1, 'evening', 3720, 310, 27, 'Começando na corrida · Tijuca', 'Saí do sofá há poucos meses. Meta: 10 km em menos de uma hora.'],
  ['u_andre', 'André Sampaio', 38, 'rj:Barra da Tijuca', 'hyrox crossfit strength', 3, 'early evening', 2460, 7420, 940, 'Coach no Box Barra · Hyrox', 'Treinador há 12 anos. Técnica primeiro, carga depois.'],
  ['u_camila', 'Camila Rezende', 29, 'rj:Recreio', 'hyrox run', 3, 'early weekend', 2520, 5230, 1204, 'Atleta de Hyrox · Patrocinada pela Maré Alta', 'Competindo pelo país. Compartilho treino bom e treino ruim.'],
  ['u_thiago', 'Thiago Barreto', 35, 'rj:Barra da Tijuca', 'hyrox strength', 2, 'evening', 2790, 2110, 163, 'Hyrox · Engenheiro · Barra da Tijuca', 'Parceiro de dupla do Gabriel. Fã de wall ball, infelizmente.'],
  ['u_renata', 'Renata Falcão', 27, 'rj:Barra da Tijuca', 'crossfit hyrox', 2, 'lunch evening', 3010, 1890, 205, 'CrossFit e Hyrox · Fisioterapeuta', 'Cuido de joelho dos outros e maltrato o meu nos burpees.'],
  ['u_bruno', 'Bruno Azevedo', 41, 'rj:Lagoa', 'cycling triathlon', 3, 'early weekend', 2610, 4980, 340, 'Ciclista · Arquiteto · Lagoa', 'Vista Chinesa toda terça, faça sol ou chuva fina.'],
  ['u_leticia', 'Letícia Nogueira', 30, 'rj:Ipanema', 'beach_tennis run', 2, 'early weekend', 3180, 1650, 276, 'Beach tennis · Designer · Ipanema', 'Areia às sete, reunião às nove.'],
  ['u_felipe', 'Felipe Arantes', 26, 'rj:Botafogo', 'run hyrox', 2, 'evening', 2480, 2340, 189, 'Corredor · Dados e produto · Botafogo', 'Corro na enseada e faço gráfico de tudo.'],
  ['u_marina', 'Marina Lacerda', 34, 'rj:Leblon', 'triathlon swim', 3, 'early evening', 2590, 5610, 298, 'Triatleta · Médica · Leblon', 'Plantão, piscina, repete.'],
  ['u_pedro', 'Pedro Quintela', 45, 'rj:Copacabana', 'run', 2, 'early', 3050, 2480, 154, 'Corredor de rua · Professor · Copacabana', 'Do Leme ao Pontal, literalmente.'],
  ['u_isabela', 'Isabela Fontes', 23, 'rj:Tijuca', 'crossfit strength', 1, 'evening', 3600, 540, 88, 'Começando no CrossFit · Estudante', 'Primeira barra fixa: em breve.'],
  ['u_caio', 'Caio Drummond', 32, 'rj:Recreio', 'triathlon run cycling', 2, 'early weekend', 2660, 2950, 221, 'Triatleta amador · Recreio', 'Treinando para o primeiro meio triathlon.'],
  ['u_vanessa', 'Vanessa Couto', 37, 'rj:Barra da Tijuca', 'hyrox run yoga', 2, 'early', 2980, 2260, 247, 'Hyrox · Empreendedora · Barra da Tijuca', 'Mãe de dois, treino de um. Todo dia um pouco.'],
  ['u_diego', 'Diego Salles', 28, 'rj:Barra da Tijuca', 'crossfit hyrox strength', 3, 'evening', 2570, 4120, 356, 'CrossFit · Militar · Barra da Tijuca', 'Quem chega cedo escolhe a barra.'],
  ['u_helena', 'Helena Bastos', 52, 'rj:Lagoa', 'run yoga', 2, 'early', 3290, 3150, 132, 'Corredora 50+ · Lagoa', 'Comecei aos 44. Ainda estou melhorando.'],
  ['u_otavio', 'Otávio Meireles', 39, 'rj:Leblon', 'beach_tennis padel', 2, 'evening weekend', 3400, 1430, 311, 'Beach tennis e padel · Leblon', 'Jogo em dupla, perco em dupla.'],
  ['u_natalia', 'Natália Siqueira', 25, 'rj:Botafogo', 'swim run', 2, 'early', 3120, 1720, 143, 'Nadadora · Bióloga · Botafogo', 'Mar aberto quando dá, piscina quando chove.'],
  ['u_marcelo', 'Marcelo Pimenta', 47, 'rj:Recreio', 'cycling', 2, 'weekend early', 3300, 2020, 97, 'Ciclista de fim de semana · Recreio', 'Pedal longo e pão na chapa.'],
  ['u_joana', 'Joana Teles', 33, 'rj:Barra da Tijuca', 'hyrox crossfit', 2, 'evening', 2890, 2390, 198, 'Hyrox · Advogada · Barra da Tijuca', 'Segunda prova do ano a caminho.'],
  ['u_sandra', 'Sandra Moraes', 58, 'sp:Moema', 'swim', 3, 'early', 3500, 7350, 264, 'Nadadora master · Moema', 'Quatro décadas de piscina. Os 200 m borboleta ainda me assustam.'],
  ['u_rodrigo', 'Rodrigo Peixoto', 44, 'sp:Ibirapuera', 'run', 3, 'early', 2340, 7010, 1530, 'Coach de corrida · Assessoria Passo Firme', 'Planilha é conversa. Treino há 18 anos quem corre no parque.'],
  ['u_beatriz', 'Beatriz Lemos', 28, 'sp:Vila Madalena', 'run cycling', 2, 'early weekend', 2820, 2680, 319, 'Corredora · Jornalista · Vila Madalena', 'Subo ladeira por esporte e por falta de opção.'],
  ['u_gustavo', 'Gustavo Rangel', 36, 'sp:Itaim Bibi', 'padel tennis', 2, 'lunch evening', 3450, 1980, 402, 'Padel · Mercado financeiro · Itaim', 'Almoço rápido, saque lento.'],
  ['u_larissa', 'Larissa Vidal', 26, 'sp:Pinheiros', 'run', 2, 'early', 2760, 2450, 236, 'Corredora · Nutricionista · Pinheiros', 'Longão de domingo é sagrado.'],
  ['u_eduardo', 'Eduardo Farias', 40, 'sp:Mooca', 'run strength', 2, 'evening', 2990, 2170, 175, 'Corredor · Mooca Runners', 'Da Mooca para o mundo, a 5 por quilômetro.'],
  ['u_patricia', 'Patrícia Goulart', 35, 'sp:Vila Mariana', 'triathlon run', 3, 'early', 2690, 4730, 287, 'Triatleta · Engenheira · Vila Mariana', 'Transição rápida é meio caminho.'],
  ['u_henrique', 'Henrique Luz', 31, 'sp:Pinheiros', 'beach_tennis', 2, 'evening weekend', 3380, 1540, 260, 'Beach tennis · Pinheiros', 'Tem areia em São Paulo, sim.'],
  ['u_carolina', 'Carolina Mattos', 29, 'sp:Itaim Bibi', 'hyrox strength', 2, 'early', 2870, 2590, 344, 'Hyrox · Consultora · Itaim', 'Viajo a trabalho e procuro trenó em toda cidade.'],
  ['u_igor', 'Igor Valadares', 22, 'sp:Mooca', 'soccer run', 1, 'evening', 3150, 620, 119, 'Futebol de várzea · Mooca', 'Lateral que corre mais do que joga.'],
  ['u_aline', 'Aline Queiroz', 38, 'sp:Moema', 'swim triathlon', 2, 'early lunch', 3080, 2870, 151, 'Nadadora · Professora · Moema', 'Aprendi a nadar aos 30.'],
  ['u_fabio', 'Fábio Correia', 49, 'sp:Vila Madalena', 'cycling', 3, 'early weekend', 3000, 5890, 208, 'Ciclista · Vila Madalena', 'Estrada antes das seis, cidade depois.'],
  ['u_tatiana', 'Tatiana Brito', 32, 'sp:Ibirapuera', 'run yoga', 1, 'weekend', 3650, 480, 74, 'Voltando a correr · Ibirapuera', 'Pausa de dois anos. Agora sem pressa.'],
  ['u_vinicius', 'Vinícius Amaral', 27, 'sp:Pinheiros', 'crossfit strength', 2, 'evening', 3100, 2230, 192, 'CrossFit · Desenvolvedor · Pinheiros', 'Corrijo bug e postura.'],
  ['u_mariana', 'Mariana Seixas', 30, 'sp:Vila Mariana', 'tennis yoga', 2, 'weekend early', 3480, 1310, 167, 'Tênis · Psicóloga · Vila Mariana', 'Backhand em construção.'],
  ['u_paulo', 'Paulo Esteves', 55, 'sp:Mooca', 'run', 2, 'early', 3220, 3560, 139, 'Maratonista · Mooca Runners', 'Onze maratonas. A próxima é sempre a melhor.'],
  ['u_yasmin', 'Yasmin Coelho', 24, 'sp:Itaim Bibi', 'padel beach_tennis', 1, 'evening', 3700, 390, 211, 'Começando no padel · Itaim', 'Entrei pelo convite, fiquei pela turma.'],
  ['u_daniel', 'Daniel Portela', 34, 'sp:Vila Madalena', 'soccer strength', 2, 'evening', 3260, 1190, 145, 'Futebol society · Vila Madalena', 'Quinta à noite não marco nada.'],
];

const PRO_USERS = new Set(['u_camila', 'u_ricardo', 'u_andre', 'u_rodrigo', 'u_marina']);

export const people: Person[] = rows.map(
  ([id, name, age, place, sports, level, times, tenK, xp, connections, headline, bio]) => {
    const [city, neighborhood] = place.split(':') as [CityId, string];
    return {
      id,
      name,
      age,
      headline,
      bio,
      city,
      neighborhood,
      sports: sports.split(' ') as SportId[],
      level: LEVELS[level - 1],
      times: times.split(' ') as TrainingTime[],
      tenK,
      xp,
      connections,
      isPro: PRO_USERS.has(id),
    };
  },
);

/** Gabriel's connections inside the demo. Lucas is out on purpose: his request is pending. */
export const GABRIEL_CONNECTIONS = [
  'u_juliana',
  'u_ricardo',
  'u_andre',
  'u_camila',
  'u_thiago',
  'u_renata',
  'u_bruno',
  'u_felipe',
  'u_leticia',
  'u_vanessa',
  'u_diego',
  'u_joana',
  'u_caio',
  'u_carolina',
  'u_rodrigo',
  'u_beatriz',
];

/** Riegel's formula: time over a new distance from a known one. */
const riegel = (tenK: number, km: number) => Math.round(tenK * (km / 10) ** 1.06);

function recordsFor(person: Person, now: Date): PersonalRecord[] {
  const random = createRandom(`records:${person.id}`);
  const verified = person.level !== 'beginner';
  const time = (label: string, sport: SportId, value: number, daysAgo = random.int(100, 700)) => ({
    id: `pr_${person.id}_${label.replace(/\W+/g, '').toLowerCase()}`,
    sport,
    label,
    kind: 'time' as const,
    value,
    date: at(now, -daysAgo, 8).toISOString(),
    verified,
  });
  const out: PersonalRecord[] = [];
  if (person.sports.includes('run') || person.sports.includes('triathlon')) {
    out.push(time('5 km', 'run', riegel(person.tenK, 5)));
    out.push(time('10 km', 'run', person.tenK, person.id === 'u_gabriel' ? 5 : undefined));
    if (person.level !== 'beginner') out.push(time('21 km', 'run', riegel(person.tenK, 21.0975)));
    if (person.level === 'advanced' || ['u_paulo', 'u_juliana'].includes(person.id)) {
      out.push(time('42 km', 'run', riegel(person.tenK, 42.195)));
    }
  }
  if (person.sports.includes('hyrox')) {
    const isGabriel = person.id === 'u_gabriel';
    out.push(
      time('Hyrox', 'hyrox', Math.round(person.tenK * 1.72), isGabriel ? 30 : random.int(40, 300)),
    );
  }
  if (person.sports.includes('strength') || person.sports.includes('crossfit')) {
    const base = { beginner: 70, intermediate: 125, advanced: 165 }[person.level];
    out.push({
      id: `pr_${person.id}_squat`,
      sport: 'strength',
      label: '1RM de agachamento',
      kind: 'weight',
      value: person.id === 'u_gabriel' ? 140 : base + random.int(-4, 4) * 5,
      date: at(now, -random.int(30, 400), 19).toISOString(),
      verified: false,
    });
  }
  return out;
}

type ResumeRow = [
  kind: ResumeItem['kind'],
  title: string,
  startDaysAgo: number,
  endDaysAgo?: number,
  resultSec?: number,
  placing?: string,
];

const resumes: Record<string, ResumeRow[]> = {
  u_gabriel: [
    ['race', 'Desafio Híbrido Niterói', 30, undefined, 4365, '14º na categoria 30-34'],
    ['race', 'Meia da Enseada 21K', 142, undefined, 5710, '88º na categoria 30-34'],
    ['race', 'Copa Funcional da Barra', 251, undefined, 4610, '22º na categoria 30-34'],
    ['race', 'Corrida do Aterro 10K', 338, undefined, 2655, '41º na categoria 30-34'],
    ['club', 'Rio Híbrido Club (founder)', 540],
    ['club', 'Box Barra', 910],
    ['club', 'Grupo de corrida do trabalho', 1500, 930],
    ['certification', 'Curso de treinador funcional, nível 1', 400],
  ],
  u_juliana: [
    ['race', 'Corrida das Pontes 10K', 47, undefined, 2940, '19ª na categoria 30-34'],
    ['race', 'Meia do Parque 21K', 120, undefined, 6590, '35ª na categoria 30-34'],
    ['race', 'Revezamento da Serra', 190, undefined, 8120, '6º por equipes'],
    ['race', 'Maratona das Colinas 42K', 262, undefined, 13890, '71ª na categoria 30-34'],
    ['race', 'Noturna da Represa 10K', 330, undefined, 2988, '24ª na categoria 30-34'],
    ['club', 'Pinheiros Run Club', 1220],
    ['certification', 'Guia voluntária de corrida inclusiva', 500],
  ],
  u_ricardo: [
    ['race', 'Triathlon da Restinga 113', 38, undefined, 17340, '5º na categoria 40-44'],
    ['race', 'Travessia do Forte 3K', 85, undefined, 2890, '9º na categoria 40-44'],
    ['race', 'Triathlon Costa Azul, olímpico', 131, undefined, 8130, '4º na categoria 40-44'],
    ['race', 'Granfondo da Serra 120K', 176, undefined, 14100, '31º na categoria 40-49'],
    ['race', 'Maratona da Baía 42K', 220, undefined, 11180, '58º na categoria 40-44'],
    ['race', 'Triathlon do Lago, sprint', 281, undefined, 4020, '2º na categoria 40-44'],
    ['race', 'Meia da Enseada 21K', 335, undefined, 5340, '20º na categoria 40-44'],
    ['club', 'Barra Tri Team', 2600],
    ['sponsor', 'Bicicletaria Dois Irmãos', 420],
    ['certification', 'Arbitragem de triathlon', 1300],
  ],
  u_camila: [
    ['race', 'Desafio Híbrido Niterói', 30, undefined, 4180, '2ª na categoria elite'],
    ['race', 'Copa Funcional da Barra', 251, undefined, 4260, '1ª na categoria elite'],
    ['sponsor', 'Maré Alta Suplementos', 310],
    ['club', 'Rio Híbrido Club', 500],
  ],
  u_andre: [
    ['club', 'Box Barra (coach)', 2900],
    ['certification', 'Treinador de força e condicionamento', 3400],
    ['certification', 'Formação em provas híbridas', 700],
  ],
};

const FILLER_RACES = [
  'Corrida da Primavera 10K',
  'Circuito dos Bairros 5K',
  'Desafio da Orla',
  'Copa dos Parques',
  'Etapa de Inverno',
];

function resumeFor(person: Person, now: Date): ResumeItem[] {
  const random = createRandom(`resume:${person.id}`);
  const generated: ResumeRow[] = random
    .sample(FILLER_RACES, person.level === 'beginner' ? 1 : random.int(2, 4))
    .map((title) => ['race', title, random.int(40, 360)]);
  return (resumes[person.id] ?? generated)
    .map(([kind, title, start, end, resultSec, placing], i) => ({
      id: `r_${person.id}_${i}`,
      kind,
      title,
      start: at(now, -start, 7).toISOString(),
      end: end === undefined ? undefined : at(now, -end, 7).toISOString(),
      resultSec,
      placing,
    }))
    .sort((a, b) => b.start.localeCompare(a.start));
}

const recommendations: Record<string, [authorId: string, text: string, daysAgo: number][]> = {
  u_gabriel: [
    ['u_andre', 'Gabriel é o primeiro a chegar e o último a sair do box.', 60],
    ['u_thiago', 'Melhor dupla que já tive. Puxa o ritmo sem deixar ninguém para trás.', 95],
    ['u_camila', 'Criou uma comunidade em que atleta novo se sente em casa.', 140],
  ],
  u_juliana: [
    ['u_rodrigo', 'Disciplina rara. Cumpre a planilha e ainda anima o grupo.', 80],
    ['u_larissa', 'Companhia certa para longão difícil.', 160],
  ],
  u_ricardo: [['u_marina', 'Generoso com quem está começando no triathlon.', 200]],
  u_andre: [['u_gabriel', 'Me ensinou a treinar com cabeça. Mudou meu resultado.', 75]],
  u_lucas: [['u_pedro', 'Evoluiu muito em poucos meses e não falta.', 20]],
};

function connectionMap(): Map<string, Set<string>> {
  const random = createRandom('connections');
  const map = new Map(people.map((p) => [p.id, new Set<string>()]));
  const link = (a: string, b: string) => {
    map.get(a)?.add(b);
    map.get(b)?.add(a);
  };
  GABRIEL_CONNECTIONS.forEach((other) => link('u_gabriel', other));
  for (const person of people) {
    if (person.id === 'u_gabriel') continue;
    const others = people.filter((o) => o.id !== person.id && o.id !== 'u_gabriel');
    const near = others.filter(
      (o) => o.city === person.city || o.sports.some((s) => person.sports.includes(s)),
    );
    random.sample(near, 5).forEach((o) => link(person.id, o.id));
  }
  return map;
}

const PINNED: Record<string, string[]> = {
  u_gabriel: [`post:${DEMO_IDS.post}`, 'medal:m_founder', 'medal:m_100h'],
};

const HOURS_PER_WORKOUT = 1.05;
const STEPS_PER_WORKOUT = 5600;

export function buildUsers(now: Date): User[] {
  const connections = connectionMap();
  return people.map(({ tenK: _tenK, connections: total, isPro, ...person }) => {
    const random = createRandom(`user:${person.id}`);
    const source = people.find((p) => p.id === person.id)!;
    const connectionIds = [...connections.get(person.id)!].sort();
    const resume = resumeFor(source, now);
    const perWeek = { beginner: 2.4, intermediate: 4.4, advanced: 5.8 }[person.level];
    const workouts = Math.round(
      person.id === 'u_gabriel'
        ? 268
        : person.id === 'u_lucas'
          ? 74
          : perWeek * random.between(46, 52),
    );
    const endurance = person.sports.some((s) => ['run', 'cycling', 'triathlon'].includes(s));
    const kmEach = person.sports.includes('cycling') ? 28 : endurance ? 8.2 : 2;
    const races = resume.filter((r) => r.kind === 'race' && r.start > at(now, -365).toISOString());
    const medalIds = ['m_first'];
    if (person.level !== 'beginner') medalIds.push('m_streak7', 'm_race', 'm_10k', 'm_team');
    if (person.level === 'advanced') medalIds.push('m_21k', 'm_100h', 'm_race5');
    if (person.id === 'u_gabriel') medalIds.push('m_21k', 'm_founder', 'm_100h');
    if (person.id === 'u_juliana') medalIds.push('m_21k', 'm_42k', 'm_race5');
    return {
      ...person,
      isPro: Boolean(isPro),
      photo: person.id in avatarPicks ? photoSeed(avatarPicks[person.id]) : undefined,
      goal:
        person.id === DEMO_IDS.gabriel
          ? { kind: 'race' as const, eventId: DEMO_IDS.goalEvent }
          : undefined,
      connectionIds,
      connectionsCount: Math.max(total, connectionIds.length),
      followingIds: connectionIds,
      stats: {
        workouts,
        km: person.id === 'u_gabriel' ? 1184 : Math.round(workouts * kmEach),
        steps: Math.round(workouts * STEPS_PER_WORKOUT),
        hours: Math.round(workouts * HOURS_PER_WORKOUT),
        races: races.length,
      },
      records: recordsFor(source, now),
      resume,
      medalIds,
      pinned: PINNED[person.id] ?? medalIds.slice(-2).map((id) => `medal:${id}`),
      // His request is pending: accepting it opens this part of his profile.
      visibility: person.id === DEMO_IDS.lucas ? { records: 'connections' as const } : undefined,
      recommendations: (recommendations[person.id] ?? []).map(
        ([authorId, text, daysAgo], i): Recommendation => ({
          id: `rec_${person.id}_${i}`,
          authorId,
          text,
          createdAt: at(now, -daysAgo, 12).toISOString(),
        }),
      ),
    };
  });
}

/** Recent XP history of Gabriel, newest first. */
export function buildXpHistory(now: Date) {
  const reasons = [
    'workout',
    'checkin',
    'workout',
    'streak',
    'workout',
    'community',
    'challenge',
  ] as const;
  return Array.from({ length: 24 }, (_, i) => {
    const reason = reasons[i % reasons.length];
    return {
      id: `xp_${i}`,
      reason,
      amount: XP[reason],
      createdAt: at(now, -(i * 3 + 1), 20).toISOString(),
    };
  });
}
