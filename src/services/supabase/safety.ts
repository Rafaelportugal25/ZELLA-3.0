import type { SafetyService } from '@/services/types';

import { load, run } from './client';
import { network } from './connection';
import { Decision, z } from './views';

export const safety: SafetyService = {
  report: async (target, item, reason, details) => {
    await run('report', { target, item, reason, details });
  },
  block: async (person) => {
    await run('block', { person });
  },
  unblock: async (person) => {
    await run('unblock', { person });
  },
  blocked: () => network('blocked'),
  decisions: () => load(z.array(Decision), 'my_decisions'),
  appeal: async (decision, body) => {
    await run('appeal', { decision, body });
  },
};
