import type { TeamService } from '@/services/types';

import { ServiceError } from '../errors';
import { newId } from './crypto';
import { load, run, supabase, toServiceError } from './client';
import { AppError, Appeal, LogLine, Reported, z } from './views';

/** The second factor of the session in the app. */
async function factors() {
  const { data, error } = await supabase().auth.mfa.listFactors();
  if (error) throw toServiceError(error);
  return data;
}

export const team: TeamService = {
  factor: async () => {
    const { data, error } = await supabase().auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw toServiceError(error);
    if (data.currentLevel === 'aal2') return 'ready';
    return data.nextLevel === 'aal2' ? 'code' : 'setup';
  },
  startFactor: async () => {
    // One that was started and never finished would hold the place of the new one.
    for (const { id, status } of (await factors()).all) {
      if (status === 'unverified') await supabase().auth.mfa.unenroll({ factorId: id });
    }
    const { data, error } = await supabase().auth.mfa.enroll({
      factorType: 'totp',
      issuer: 'ZELLA',
      friendlyName: `zella-${newId().slice(0, 8)}`,
    });
    if (error) throw toServiceError(error);
    return { id: data.id, uri: data.totp.uri, secret: data.totp.secret };
  },
  confirmFactor: async (code, id) => {
    const factorId = id ?? (await factors()).totp[0]?.id;
    if (!factorId) throw new ServiceError('not_found');
    const { error } = await supabase().auth.mfa.challengeAndVerify({ factorId, code });
    if (error?.code?.startsWith('mfa_verification')) throw new ServiceError('invalid_credentials');
    if (error) throw toServiceError(error);
  },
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
