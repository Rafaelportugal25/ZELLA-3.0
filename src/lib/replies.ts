import type { Message } from '@/types/models';

interface Lines {
  event: string;
  workout: string;
  /** Said one after the other, then again from the start. */
  text: string[];
}

/** People who answer in the demo. The others only receive the message. */
const LINES: Record<string, Lines> = {
  u_juliana: {
    event: 'Bora! Te vejo lá 🙌',
    workout: 'Que treino! Quero esse ritmo para mim.',
    text: [
      'Bora! Te vejo lá 🙌',
      'Combinado. Levo o café.',
      'Me manda o horário que eu me organizo.',
    ],
  },
  u_andre: {
    event: 'Boa escolha. Vamos ajustar a semana para chegar bem.',
    workout: 'Vi aqui. Boa execução. Amanhã é leve.',
    text: ['Fechado. Capricha no sono hoje.', 'Boa! Qualquer dor, me avisa.'],
  },
  u_thiago: {
    event: 'Tô dentro! Já vou me organizar 💪',
    workout: 'Animal! Assim eu não te alcanço.',
    text: ['Tô dentro!', 'Boa. Te vejo no box.', 'Só não me peça mais wall ball.'],
  },
  u_camila: {
    event: 'Que legal! Vou tentar ir também.',
    workout: 'Muito bom! A consistência está aparecendo.',
    text: ['Boa! Depois me conta como foi.', 'Isso aí. Um treino de cada vez.'],
  },
  u_lucas: {
    event: 'Nunca fui em um desses. Vou com você!',
    workout: 'Uau! Um dia eu chego lá.',
    text: ['Valeu por aceitar! Bora treinar um dia desses?', 'Fechado! Só não corre muito rápido.'],
  },
  u_marina: {
    event: 'Se o plantão deixar, eu vou!',
    workout: 'Ritmo bom! Dá para treinarmos juntos.',
    text: ['Oi! Vamos marcar um treino?', 'Combinado. Terça à noite funciona para mim.'],
  },
};

/** What somebody in the thread answers, or null when nobody does. `before`: answers already given. */
export function replyTo(
  memberIds: string[],
  message: Pick<Message, 'attachment'>,
  before: number,
): { authorId: string; text: string } | null {
  const authorId = memberIds.find((id) => id in LINES);
  if (!authorId) return null;
  const { event, workout, text } = LINES[authorId];
  const kind = message.attachment?.kind;
  if (kind === 'event') return { authorId, text: event };
  if (kind === 'activity') return { authorId, text: workout };
  return { authorId, text: text[before % text.length] };
}
