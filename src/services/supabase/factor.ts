import type { AuthService } from '@/services/types';
import { useSession } from '@/store/session';

import { ServiceError } from '../errors';
import { newId, supabase, toServiceError } from './client';
import { loadMe } from './user';

/** The second factor of the session in the app. */
async function factors() {
  const { data, error } = await supabase().auth.mfa.listFactors();
  if (error) throw toServiceError(error);
  return data;
}

export const factor: Pick<AuthService, 'factor' | 'startFactor' | 'confirmFactor' | 'dropFactor'> =
  {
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
      if (error?.code?.startsWith('mfa_verification'))
        throw new ServiceError('invalid_credentials');
      if (error) throw toServiceError(error);
      if (!useSession.getState().needsCode) return;
      // The entry that had stopped halfway goes on.
      await loadMe();
      useSession.setState({ needsCode: false });
    },
    dropFactor: async (code) => {
      await factor.confirmFactor(code);
      for (const { id } of (await factors()).all) {
        const { error } = await supabase().auth.mfa.unenroll({ factorId: id });
        if (error) throw toServiceError(error);
      }
      await supabase().auth.refreshSession();
    },
  };
