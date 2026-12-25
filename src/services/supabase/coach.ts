import type { CoachService } from '@/services/types';

import { ServiceError } from '../errors';

const notYet = () => Promise.reject(new ServiceError('not_allowed'));

// PENDENTE(backend): Coach IA: chamar o modelo pela função do servidor (src/ai/README.md).
export const coach: CoachService = {
  messages: async () => [],
  send: notYet,
  apply: notYet,
  undo: notYet,
  clear: async () => undefined,
};
