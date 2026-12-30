// The notices of Stripe. Each one is only a hint to go and look: what changes here is what Stripe
// answers at that moment. The same notice twice, or two out of order, end in the same place.
import Stripe from 'npm:stripe@23.4.0';

import { call } from '../_shared/admin.ts';
import { textOf } from '../_shared/http.ts';
import { isKept, isOn, isTrue } from '../_shared/keys.ts';
import {
  isLive,
  settle,
  stripe,
  syncCharge,
  syncCheckout,
  syncRefund,
  syncSeller,
  syncSession,
  syncSubscription,
} from '../_shared/stripe.ts';

/** One for each address registered at Stripe: the common notices and the ones of accounts. */
const secrets = (Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '')
  .split(',')
  .map((secret) => secret.trim())
  .filter(Boolean);
const crypto_ = Stripe.createSubtleCryptoProvider();

interface Notice {
  id: string;
  type: string;
  livemode: boolean;
  object?: string;
  data?: { object: { id: string } & Record<string, unknown> };
  related_object?: { id: string } | null;
}

/** The notice, if Stripe signed it. */
async function read(body: string, signature: string): Promise<Notice | null> {
  if (isKept('stripe')) {
    const isTheirs = await isTrue('stripe', body, { 'stripe-signature': signature });
    return isTheirs ? (JSON.parse(body) as Notice) : null;
  }
  for (const secret of secrets) {
    try {
      await stripe().webhooks.signature!.verifyHeaderAsync(body, signature, secret, 300, crypto_);
      return JSON.parse(body) as Notice;
    } catch {
      // Signed for the other address, or by nobody.
    }
  }
  return null;
}

const idOf = (item: unknown) =>
  typeof item === 'string' ? item : ((item as { id?: string } | null)?.id ?? null);

async function follow({ type, data, related_object }: Notice): Promise<void> {
  if (type.startsWith('v2.core.account')) {
    const account = related_object?.id;
    if (!account) return;
    const now = await stripe().v2.core.accounts.retrieve(account);
    const { seller } = now.metadata?.person
      ? await call<{ seller: string | null }>('payer', { person: now.metadata.person })
      : { seller: null };
    // Only the account that this person registered here.
    if (seller === account) await syncSeller(now.metadata!.person, account);
    return;
  }
  const item = data!.object;
  if (type.startsWith('checkout.session.')) {
    if (item.mode === 'payment') return syncSession(item.id);
    return syncCheckout(item.id);
  }
  if (type.startsWith('customer.subscription.')) return syncSubscription(item.id);
  if (type.startsWith('invoice.')) {
    const parent = item.parent as { subscription_details?: { subscription?: unknown } } | null;
    const subscription = idOf(parent?.subscription_details?.subscription);
    if (subscription) await syncSubscription(subscription);
    return;
  }
  if (type === 'charge.refunded') return syncCharge(item.id);
  if (type.startsWith('charge.dispute.')) {
    const charge = idOf(item.charge);
    if (charge) await syncCharge(charge);
    return;
  }
  if (type.startsWith('refund.') || type === 'charge.refund.updated') {
    const intent = idOf(item.payment_intent);
    const { order } = await call<{ order: string | null }>('find_payment', {
      payment_intent: intent,
    });
    if (!order || !intent) return;
    const now = await stripe().refunds.retrieve(item.id);
    if (now.status === 'failed') await settle(order, 'refund_failed');
    else await syncRefund(order, intent);
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return Response.json({ error: 'not_allowed' }, { status: 405 });
  if (!isOn('stripe', secrets[0])) return Response.json({ error: 'payments_off' }, { status: 503 });
  // The signature is over these exact bytes. No notice of Stripe is near this size.
  const body = await textOf(request);
  const notice = body && (await read(body, request.headers.get('stripe-signature') ?? ''));
  if (!notice) return Response.json({ error: 'not_allowed' }, { status: 400 });
  if (notice.livemode !== isLive) return Response.json({ error: 'invalid' }, { status: 400 });

  const key = { provider: 'stripe', id: notice.id };
  try {
    const isNew = await call<boolean>('take_payment_event', { ...key, type: notice.type });
    if (isNew) {
      await follow(notice);
      await call('finish_payment_event', key);
    }
    return Response.json({ received: true, isNew });
  } catch (error) {
    const text =
      error instanceof Stripe.errors.StripeError ? (error.code ?? error.type) : String(error);
    console.error(`${notice.type}: ${text}`);
    await call('finish_payment_event', { ...key, error: text }).catch(() => undefined);
    // Stripe tries again, for up to three days.
    return Response.json({ error: 'unknown' }, { status: 500 });
  }
});
