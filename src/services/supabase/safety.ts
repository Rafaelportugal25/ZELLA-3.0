import type { SafetyService } from '@/services/types';

import { run } from './client';
import { network } from './connection';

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
};
