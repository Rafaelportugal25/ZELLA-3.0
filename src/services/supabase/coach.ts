import { copy } from '@/lib/copy';
import type { CoachMessageView, CoachService } from '@/services/types';
import { PlanChange } from '@/types/models';

import { invoke, load, run } from './client';
import { z } from './views';

/** The version of the text the person said yes to (`copy.coach.consent`). */
const CONSENT_VERSION = '2026-12';

const Message = z.object({
  id: z.string(),
  isMine: z.boolean(),
  text: z.string(),
  createdAt: z.string(),
  change: PlanChange.optional(),
  state: z.enum(['pending', 'applied', 'undone']).optional(),
  status: z.enum(['pending', 'applied', 'kept', 'undone', 'expired']).optional(),
  source: z.enum(['model', 'rules', 'fixed']).optional(),
});

export const coach: CoachService = {
  hasConsent: () => load(z.boolean(), 'has_consent', { kind: 'health' }),
  setConsent: async (granted) => {
    await run('set_consent', { kind: 'health', version: CONSENT_VERSION, granted });
  },
  messages: async () =>
    (await load(z.array(Message), 'coach_messages')).map((message): CoachMessageView => ({
      ...message,
      status: message.status,
    })),
  send: async (text, onStep) => {
    // By then the question is saved, and the server is reading the week.
    const timer = setTimeout(() => onStep(copy.coach.reading), 900);
    try {
      await invoke('coach', { message: text.trim() });
    } finally {
      clearTimeout(timer);
    }
  },
  apply: async (message) => {
    await run('coach_apply', { message });
  },
  undo: async (message) => {
    await run('coach_undo', { message });
  },
  clear: async () => {
    await run('coach_clear');
  },
};
