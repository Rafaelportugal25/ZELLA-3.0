import { addSeconds, subMinutes } from 'date-fns';

import { createRandom } from '@/lib/random';
import { POINTS_PER_CHECKIN } from '@/lib/scoring';
import type { Activity, Comment, News, Post, SportEvent, SportId, Story } from '@/types/models';

import { assignPhotos } from './assign-photos';
import { people } from './users';

const WORKOUT_TEXT = [
  'Pernas pesadas, cabeça leve.',
  'Quase não fui. Ainda bem que fui.',
  'Do aquecimento ao fim, sem pressa.',
  'Treino em boa companhia rende o dobro.',
  'Fiz o que dava. E deu bastante.',
  'Semana fechada.',
];

// prettier-ignore
const PHOTOS: [authorId: string, sport: SportId, images: number, text: string][] = [
  ['u_camila', 'hyrox', 3, 'Bastidores da semana mais pesada do ciclo. Terceira foto é a verdade.'],
  ['u_juliana', 'run', 2, 'Longão com o Pinheiros Run. Doze quilômetros e nenhuma pressa.'],
  ['u_bruno', 'cycling', 3, 'Vista Chinesa às seis da manhã. Não canso.'],
  ['u_leticia', 'beach_tennis', 1, 'Perdemos no tie-break. Ganhamos o dia.'],
  ['u_andre', 'crossfit', 2, 'Turma das 6h cheia. Quem disse que ninguém acorda cedo?'],
  ['u_marina', 'swim', 1, 'Água a 21 graus. Coragem a 100.'],
  ['u_sandra', 'swim', 2, 'Quarenta anos de piscina e ainda aprendo a virar.'],
  ['u_rodrigo', 'run', 1, 'Lembrete do coach: treino leve é para ser leve.'],
  ['u_gustavo', 'padel', 2, 'Rodízio de quarta. Placar não será divulgado.'],
  ['u_vanessa', 'hyrox', 1, 'Treino de 25 minutos com as crianças ainda dormindo. Contou.'],
  ['u_felipe', 'run', 0, 'Pergunta sincera: vocês correm com música ou sem?'],
  ['u_beatriz', 'cycling', 2, 'Troquei a corrida pelo pedal hoje. As panturrilhas agradecem.'],
  ['u_diego', 'crossfit', 1, 'Primeiro muscle-up limpo do ano.'],
  ['u_helena', 'run', 1, 'Oito anos correndo. Comecei andando um quarteirão.'],
  ['u_carolina', 'hyrox', 0, 'Alguém conhece um box com trenó em Copacabana? Viajo para o Rio na semana que vem.'],
  ['u_caio', 'triathlon', 3, 'Primeiro treino combinado sem me perder na transição.'],
  ['u_paulo', 'run', 1, 'Camiseta da décima primeira maratona guardada. Bora para a próxima.'],
  ['u_natalia', 'swim', 2, 'Arpoador hoje estava uma piscina.'],
  ['u_mariana', 'tennis', 1, 'O backhand apareceu. Durou dois games.'],
  ['u_thiago', 'hyrox', 0, 'Dupla do Desafio Híbrido fechada com o Gabriel. Avisem a família.'],
];

// prettier-ignore
const ACHIEVEMENTS: [authorId: string, sport: SportId, title: string][] = [
  ['u_camila', 'hyrox', 'Pódio na categoria elite'],
  ['u_lucas', 'run', 'Primeiros 5 km sem parar'],
  ['u_larissa', 'run', 'Novo recorde pessoal nos 21 km'],
  ['u_diego', 'strength', 'Agachamento com 175 kg'],
  ['u_ricardo', 'triathlon', '5º lugar no Triathlon da Restinga'],
  ['u_isabela', 'crossfit', 'Primeira barra fixa'],
  ['u_patricia', 'triathlon', '100 horas de treino no ano'],
  ['u_eduardo', 'run', '30 dias seguidos de treino'],
  ['u_joana', 'hyrox', 'Novo recorde pessoal no Hyrox'],
];

// prettier-ignore
const MEDIA: [authorId: string, kind: 'podcast' | 'book', title: string, by: string, minutes: number][] = [
  ['u_rodrigo', 'podcast', 'Correr devagar para correr mais', 'Papo de Pista', 42],
  ['u_andre', 'podcast', 'Força para quem corre', 'Barra Livre', 35],
  ['u_juliana', 'book', 'O quilômetro seguinte', 'Lia Montenegro', 12],
  ['u_marina', 'podcast', 'Sono de atleta, rotina de gente', 'Recupera', 28],
  ['u_felipe', 'book', 'Números que correm', 'Tomás Varela', 9],
  ['u_vanessa', 'podcast', 'Treinar com filhos pequenos', 'Vida Ativa', 31],
];

const COMMUNITY: [communityId: string, authorId: string, title: string][] = [
  ['c_rio_hibrido', 'u_gabriel', 'Rio Híbrido Club subiu para o 2º lugar no ranking da cidade'],
  ['c_pinheiros_run', 'u_juliana', 'Pinheiros Run Club passou de 180 membros'],
  ['c_box_barra', 'u_andre', 'Box Barra abriu turma das 21h'],
  ['c_mooca_runners', 'u_paulo', 'Mooca Runners completou 4.000 km no mês'],
  ['c_padel_itaim', 'u_gustavo', 'Padel Itaim marcou o torneio interno'],
  ['c_masters_sp', 'u_sandra', 'Masters Natação SP passou de 150 horas na água no mês'],
];

const WORKOUT_COMMENTS = [
  'Que treino!',
  'Bora marcar o próximo juntos?',
  'Mandou bem demais.',
  'Esse ritmo está ficando sério.',
  'Inspirou meu treino de amanhã.',
  'Quero essa disposição.',
  'Parabéns! Merecido.',
  'Onde foi isso?',
  'Constância é tudo.',
  'Na próxima eu vou.',
];

/** For news, podcasts and the like, where "Que treino!" would make no sense. */
const COMMENTS = [
  'Boa!',
  'Salvei para ver depois.',
  'Concordo demais.',
  'Já mandei no grupo.',
  'Isso merece uma conversa.',
];

export function buildPosts(
  now: Date,
  activities: Activity[],
  events: SportEvent[],
  news: News[],
): Post[] {
  const random = createRandom('posts');
  const kudos = (authorId: string) => {
    const reach = people.find((p) => p.id === authorId)!.connections;
    return Math.round(Math.min(reach, 400) * random.between(0.12, 0.4)) + 2;
  };
  const ago = (minutes: number) => subMinutes(now, Math.round(minutes)).toISOString();
  const posts: Post[] = [];

  // Workouts: the most recent of each person first, so the feed has variety.
  const seen = new Map<string, number>();
  const chosen = activities.filter((a) => {
    const nth = seen.get(a.userId) ?? 0;
    seen.set(a.userId, nth + 1);
    return a.id === 'a_gabriel_pr_10k' || nth < 2;
  });
  for (const activity of chosen.slice(0, 64)) {
    const isRecord = activity.id === 'a_gabriel_pr_10k';
    posts.push({
      id: isRecord ? 'p_gabriel_pr_10k' : `p_${activity.id}`,
      type: 'workout',
      authorId: activity.userId,
      activityId: activity.id,
      createdAt: addSeconds(new Date(activity.startedAt), activity.durationSec + 600).toISOString(),
      text: activity.description ?? (random.chance(0.6) ? random.pick(WORKOUT_TEXT) : undefined),
      kudosCount: isRecord ? 96 : kudos(activity.userId),
    });
  }

  PHOTOS.forEach(([authorId, sport, images, text], i) =>
    posts.push({
      id: `p_photo_${i + 1}`,
      type: 'photo',
      authorId,
      sport,
      text,
      images: Array.from({ length: images }, (_, n) => `photo_${i + 1}_${n + 1}`),
      createdAt: ago(95 + i * 410),
      kudosCount: kudos(authorId),
    }),
  );
  const record = activities.find((a) => a.id === 'a_gabriel_pr_10k')!;
  posts.push({
    id: 'p_gabriel_achievement',
    type: 'achievement',
    authorId: 'u_gabriel',
    sport: 'run',
    title: 'Novo recorde pessoal nos 10 km · 42:18',
    createdAt: addSeconds(new Date(record.startedAt), record.durationSec + 1200).toISOString(),
    kudosCount: 118,
  });
  ACHIEVEMENTS.forEach(([authorId, sport, title], i) =>
    posts.push({
      id: `p_achievement_${i + 1}`,
      type: 'achievement',
      authorId,
      sport,
      title,
      createdAt: ago(240 + i * 870),
      kudosCount: kudos(authorId),
    }),
  );
  // Check-ins happened at last week's edition of recurring, free events.
  const recurring = events.filter((e) => e.lots[0].price === 0 && e.id !== 'e_simulado_box_barra');
  recurring.slice(0, 8).forEach((event, i) => {
    const [authorId, ...others] = event.goingIds.filter((u) => u !== 'u_gabriel');
    posts.push({
      id: `p_checkin_${i + 1}`,
      type: 'checkin',
      authorId,
      eventId: event.id,
      withIds: others.slice(0, 4),
      points: POINTS_PER_CHECKIN,
      createdAt: ago(600 + i * 1130),
      kudosCount: kudos(authorId),
    });
  });
  news.slice(0, 8).forEach((article, i) =>
    posts.push({
      id: `p_news_${i + 1}`,
      type: 'news',
      authorId: 'u_rodrigo',
      newsId: article.id,
      createdAt: article.publishedAt,
      kudosCount: random.int(20, 160),
    }),
  );
  MEDIA.forEach(([authorId, kind, title, by, minutes], i) =>
    posts.push({
      id: `p_media_${i + 1}`,
      type: 'media',
      authorId,
      kind,
      title,
      by,
      minutes,
      createdAt: ago(420 + i * 1500),
      kudosCount: kudos(authorId),
    }),
  );
  COMMUNITY.forEach(([communityId, authorId, title], i) =>
    posts.push({
      id: `p_community_${i + 1}`,
      type: 'community',
      authorId,
      communityId,
      title,
      createdAt: ago(180 + i * 1700),
      kudosCount: kudos(authorId),
    }),
  );
  assignPhotos(posts, activities);
  return posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function buildComments(now: Date, posts: Post[]): Comment[] {
  return posts.flatMap((post) => {
    const random = createRandom(`comments:${post.id}`);
    const amount = post.id === 'p_gabriel_pr_10k' ? 6 : random.int(0, 4);
    const authors = random.sample(
      people.filter((p) => p.id !== post.authorId && p.id !== 'u_gabriel'),
      amount,
    );
    const isWorkout = ['workout', 'achievement', 'checkin'].includes(post.type);
    const texts = random.sample(isWorkout ? WORKOUT_COMMENTS : COMMENTS, amount);
    const age = now.getTime() - new Date(post.createdAt).getTime();
    return authors.map((author, i) => ({
      id: `cm_${post.id}_${i + 1}`,
      postId: post.id,
      authorId: author.id,
      text: texts[i],
      // Spread between the post and now, in order.
      createdAt: new Date(now.getTime() - age * (1 - (i + 1) / (amount + 1))).toISOString(),
      likes: random.int(0, 9),
    }));
  });
}

// prettier-ignore
const STORIES: [userId: string, sport: SportId, seen: boolean, ...texts: string[]][] = [
  ['u_juliana', 'run', false, 'Café antes ou depois?', 'Depois. Sempre depois.'],
  ['u_camila', 'hyrox', false, 'Trenó às 6h', 'Sobrevivi'],
  ['u_andre', 'crossfit', false, 'Simulado hoje, 18h. Quem vem?'],
  ['u_bruno', 'cycling', false, 'Vista Chinesa vazia'],
  ['u_thiago', 'hyrox', false, 'Cem wall balls. Por quê?'],
  ['u_leticia', 'beach_tennis', false, 'Areia perfeita', 'Vento nem tanto'],
  ['u_felipe', 'run', true, 'Enseada no fim da tarde'],
  ['u_vanessa', 'yoga', true, 'Dez minutos de mobilidade'],
];

export function buildStories(now: Date): Story[] {
  return STORIES.map(([userId, sport, seen, ...texts], i) => ({
    userId,
    seen,
    frames: texts.map((text, n) => ({
      id: `s_${userId.slice(2)}_${n + 1}`,
      sport,
      text,
      createdAt: subMinutes(now, 60 + i * 95 - n * 10).toISOString(),
    })),
  }));
}
