import { Platform } from 'react-native';

import type { ProService } from '@/services/types';

import { ServiceError } from '../errors';
import { ask, invoke, load, myId, run, supabase } from './client';
import { ProOffer, Subscription, z } from './views';

export const pro: ProService = {
  isPro: () => load(z.boolean(), 'is_pro'),
  subscription: () => load(Subscription.nullable(), 'my_subscription'),
  offer: async () => {
    // PENDENTE(backend): Pro no celular: compra pela loja (RevenueCat). Até lá, assina-se no site.
    if (Platform.OS !== 'web') return null;
    const offer = await load(ProOffer.nullable(), 'pro_offer');
    return offer && { ...offer, monthly: offer.monthly / 100, yearly: offer.yearly / 100 };
  },
  checkout: async (plan) =>
    (await invoke<{ url: string }>('payments', { action: 'subscribe', plan })).url,
  restore: async () => (await invoke<{ isPro: boolean }>('payments', { action: 'restore' })).isPro,
  manage: async () => (await invoke<{ url: string }>('payments', { action: 'portal' })).url,
  // Only the payment turns it on.
  setPro: () => Promise.reject(new ServiceError('not_allowed')),
  claimPaywall: async (trigger) => {
    if ((await pro.offer()) === null || (await pro.isPro())) return false;
    const rows = await ask(
      supabase()
        .from('paywall_claims')
        .upsert({ user_id: await myId(), trigger }, { ignoreDuplicates: true })
        .select('trigger'),
    );
    return rows.length > 0;
  },
  claimDuePaywall: async (triggers) => {
    if ((await pro.offer()) === null) return null;
    const due = await run('claim_due_paywall', { triggers: [...triggers] });
    return triggers.find((trigger) => trigger === due) ?? null;
  },
};
