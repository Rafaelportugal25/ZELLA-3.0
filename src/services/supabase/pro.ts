import type { ProService } from '@/services/types';

import { ServiceError } from '../errors';
import { ask, load, myId, supabase } from './client';
import { z } from './views';

const notYet = () => Promise.reject(new ServiceError('payments_off'));

// PENDENTE(backend): Pagamento: assinatura com recibo conferido no servidor.
export const pro: ProService = {
  isPro: () => load(z.boolean(), 'is_pro'),
  offer: async () => null,
  checkout: notYet,
  restore: notYet,
  manage: notYet,
  setPro: notYet,
  claimPaywall: async (trigger) => {
    // Nothing to sell yet, so nothing to offer.
    if ((await pro.offer()) === null || (await pro.isPro())) return false;
    const rows = await ask(
      supabase()
        .from('paywall_claims')
        .upsert({ user_id: await myId(), trigger }, { ignoreDuplicates: true })
        .select('trigger'),
    );
    return rows.length > 0;
  },
  claimDuePaywall: async () => null,
};
