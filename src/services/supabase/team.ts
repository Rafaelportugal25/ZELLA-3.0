import type { TeamService } from '@/services/types';

import { newId } from './crypto';
import { load, run } from './client';
import { AppError, Appeal, LogLine, Reported, z } from './views';

export const team: TeamService = {
  queue: () => load(z.array(Reported), 'moderation_queue'),
  decide: async ({ target, id, action, note, days }) => {
    await run('moderate', { target, item: id, action, note, days });
  },
  appeals: () => load(z.array(Appeal), 'appeals'),
  answerAppeal: async (decision, accept, answer) => {
    await run('answer_appeal', { decision, accept, answer });
  },
  log: () => load(z.array(LogLine), 'moderation_log'),
  errors: () => load(z.array(AppError), 'app_errors'),
  saveNews: async (news) => {
    await run('save_news', { id: newId(), news });
  },
  removeNews: async (id) => {
    await run('remove_news', { id });
  },
};
