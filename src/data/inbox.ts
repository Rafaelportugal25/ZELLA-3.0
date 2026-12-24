import { differenceInMinutes, startOfDay, subMinutes } from 'date-fns';

import type { Message, Notification, Thread } from '@/types/models';

import { DEMO_IDS } from '@/config/routes';

const ME = DEMO_IDS.gabriel;

interface ThreadSeed {
  thread: Thread;
  /** Oldest first. */
  messages: [
    authorId: string,
    minutesAgo: number,
    text: string,
    attachment?: Message['attachment'],
  ][];
}

// Three unread messages in total: Juliana, André and the Rio Híbrido group.
const threads: ThreadSeed[] = [
  {
    thread: { id: 't_juliana', memberIds: ['u_juliana', ME], unread: 1 },
    messages: [
      ['u_juliana', 1500, 'Vi seus 10 km! 42:18 é rápido demais.'],
      [ME, 1480, 'Nem eu acreditei. Seus treinos de tiro ajudaram.'],
      ['u_juliana', 24, 'Vou ao Rio no mês que vem. Bora correr na orla?'],
    ],
  },
  {
    thread: { id: 't_andre', memberIds: ['u_andre', ME], unread: 1 },
    messages: [
      [ME, 420, 'Coach, hoje vou de tênis novo ou velho?'],
      [
        'u_andre',
        70,
        'Velho. Tênis novo não estreia em simulado. Te espero às 18h.',
        { kind: 'event', id: DEMO_IDS.todayEvent },
      ],
    ],
  },
  {
    thread: {
      id: 't_rio_hibrido',
      communityId: DEMO_IDS.rioHibrido,
      memberIds: [ME, 'u_thiago', 'u_camila', 'u_vanessa', 'u_joana'],
      unread: 1,
    },
    messages: [
      ['u_camila', 310, 'Subimos para segundo no ranking!'],
      [ME, 300, 'Primeiro está logo ali. Quem vai ao simulado hoje?'],
      ['u_thiago', 130, 'Eu vou. Levo o gelo.'],
    ],
  },
  {
    thread: { id: 't_thiago', memberIds: ['u_thiago', ME], unread: 0 },
    messages: [
      ['u_thiago', 2900, 'Dupla fechada então?'],
      [ME, 2890, 'Fechada. Você fica com o wall ball.', { kind: 'event', id: DEMO_IDS.goalEvent }],
    ],
  },
  {
    thread: {
      id: 't_box_barra',
      communityId: 'c_box_barra',
      memberIds: [ME, 'u_andre', 'u_renata', 'u_diego', 'u_isabela'],
      unread: 0,
    },
    messages: [
      ['u_diego', 4300, 'Alguém esqueceu uma corda azul?'],
      ['u_renata', 4280, 'Minha! Guarda para mim.'],
    ],
  },
  {
    thread: { id: 't_camila', memberIds: ['u_camila', ME], unread: 0 },
    messages: [
      [ME, 7300, 'Como você divide a corrida entre as estações?'],
      ['u_camila', 7200, 'Os dois primeiros quilômetros mais lentos. Sempre.'],
    ],
  },
  {
    thread: { id: 't_ricardo', memberIds: ['u_ricardo', ME], unread: 0 },
    messages: [
      ['u_ricardo', 10100, 'Sábado tem transição no Recreio. Apareça.'],
      [ME, 10000, 'Vou de espectador, com café.'],
    ],
  },
  {
    thread: { id: 't_felipe', memberIds: ['u_felipe', ME], unread: 0 },
    messages: [['u_felipe', 14500, 'Montei um gráfico do seu ritmo. Está caindo bonito.']],
  },
];

export function buildInbox(now: Date): { threads: Thread[]; messages: Message[] } {
  return {
    threads: threads.map((t) => t.thread),
    messages: threads.flatMap(({ thread, messages }) =>
      messages.map(([authorId, minutesAgo, text, attachment], i) => ({
        id: `msg_${thread.id}_${i + 1}`,
        threadId: thread.id,
        authorId,
        text,
        attachment,
        createdAt: subMinutes(now, minutesAgo).toISOString(),
      })),
    ),
  };
}

type NotificationRow = [
  kind: Notification['kind'],
  actorId: string | undefined,
  text: string,
  href: string,
];

// Newest first. The first five are unread.
// prettier-ignore
const notifications: NotificationRow[] = [
  ['connection', 'u_lucas', 'quer se conectar com você', '/people?tab=requests'],
  ['event', undefined, 'Simulado de Estações · Box Barra é hoje, às 18h', `/event/${DEMO_IDS.todayEvent}`],
  ['comment', 'u_camila', 'comentou no seu recorde dos 10 km', `/post/${DEMO_IDS.post}`],
  ['community', undefined, 'Rio Híbrido Club subiu para o 2º lugar no Rio', `/community/${DEMO_IDS.rioHibrido}`],
  ['kudos', 'u_juliana', 'e mais 12 pessoas deram kudos no seu treino', `/post/${DEMO_IDS.post}`],
  ['plan', undefined, 'Seu treino de hoje está pronto', '/plan'],
  ['kudos', 'u_thiago', 'deu kudos no seu recorde', `/post/${DEMO_IDS.post}`],
  ['event', 'u_vanessa', 'também vai ao Desafio Híbrido Rio', `/event/${DEMO_IDS.goalEvent}`],
  ['community', 'u_joana', 'entrou no Rio Híbrido Club', `/community/${DEMO_IDS.rioHibrido}`],
  ['record', undefined, 'Novo recorde pessoal: 10 km em 42:18', `/activity/${DEMO_IDS.activity}`],
  ['comment', 'u_andre', 'comentou: "Que treino!"', `/post/${DEMO_IDS.post}`],
  ['community', undefined, 'Faltam 22 km para você fechar o desafio do mês', `/challenge/${DEMO_IDS.challenge}`],
  ['connection', 'u_carolina', 'aceitou seu pedido de conexão', '/profile/u_carolina'],
  ['kudos', 'u_ricardo', 'e mais 8 pessoas deram kudos no seu recorde', `/post/${DEMO_IDS.post}`],
  ['event', undefined, 'O lote 2 do Desafio Híbrido Rio está acabando', `/event/${DEMO_IDS.goalEvent}`],
  ['plan', undefined, 'Você completou uma semana inteira de treinos', '/plan'],
  ['comment', 'u_felipe', 'respondeu ao seu comentário', `/post/${DEMO_IDS.post}`],
  ['community', 'u_andre', 'publicou no Box Barra', '/community/c_box_barra'],
  ['connection', 'u_beatriz', 'aceitou seu pedido de conexão', '/profile/u_beatriz'],
  ['record', undefined, 'Nova conquista: Cem horas', '/profile/me'],
];

const UNREAD = 5;
/** The first ones talk about today. */
const ABOUT_TODAY = 6;

export function buildNotifications(now: Date): Notification[] {
  const sinceMidnight = differenceInMinutes(now, startOfDay(now));
  return notifications.map(([kind, actorId, text, href], i) => ({
    id: `nt_${i + 1}`,
    kind,
    actorId,
    text,
    href,
    // Quick at first, then a few hours apart.
    // Those about "hoje" are from today, whatever the time.
    createdAt: subMinutes(
      now,
      Math.min(
        12 + i * i * 28 + i * 9,
        i < ABOUT_TODAY ? Math.floor((sinceMidnight * (i + 1)) / (ABOUT_TODAY + 1)) : Infinity,
      ),
    ).toISOString(),
    read: i >= UNREAD,
  }));
}
