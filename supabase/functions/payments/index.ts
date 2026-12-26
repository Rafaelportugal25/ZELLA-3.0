// What a person asks about money. The app says what they want; prices, seats and rights come from
// the database, and the card is only ever typed at Stripe.
import type { User } from 'npm:@supabase/supabase-js@2.121.0';
import Stripe from 'npm:stripe@23.4.0';

import { call, personOf, Refusal } from '../_shared/admin.ts';
import { answer, corsFor, siteOf } from '../_shared/http.ts';
import {
  finishPage,
  onlyOne,
  refund,
  settle,
  stripe,
  syncSeller,
  syncSession,
  syncSubscription,
} from '../_shared/stripe.ts';

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const LOOKUP = { monthly: 'zella_pro_monthly', yearly: 'zella_pro_yearly' } as const;

interface Payer {
  customer: string | null;
  isPro: boolean;
  open: boolean;
  offer: { monthly: number; yearly: number; trialDays: number };
  hadPro: boolean;
  seller: string | null;
}
interface Seat {
  order: string;
  session?: string | null;
  /** The reservation ended, and nobody asked Stripe yet how it went. */
  isOver?: boolean;
  allowsPix: boolean;
  priceCents: number;
  eventName: string;
  expiresAt: number;
}

const ids = (value: unknown): string => {
  if (typeof value !== 'string' || !UUID.test(value)) throw new Refusal('not_found');
  return value;
};

/** The same key with other values is refused, and the address may change between two tries. */
async function keyFor(what: string, user: User): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(user.email));
  const mark = [...new Uint8Array(bytes).slice(0, 6)].map((b) => b.toString(16).padStart(2, '0'));
  return `${what}-${user.id}-${mark.join('')}`;
}

async function customerOf(user: User, payer: Payer): Promise<string> {
  if (payer.customer) return payer.customer;
  const made = await stripe().customers.create(
    { email: user.email, preferred_locales: ['pt-BR'], metadata: { person: user.id } },
    { idempotencyKey: await keyFor('customer', user) },
  );
  return call<string>('save_customer', { person: user.id, stripe_id: made.id });
}

async function portal(customer: string, site: string): Promise<string> {
  const page = await stripe().billingPortal.sessions.create({
    customer,
    locale: 'pt-BR',
    return_url: `${site}/pro`,
  });
  return page.url;
}

async function subscribe(user: User, site: string, plan: unknown): Promise<string> {
  if (plan !== 'monthly' && plan !== 'yearly') throw new Refusal('invalid');
  const payer = await call<Payer>('payer', { person: user.id });
  if (!payer.open) throw new Refusal('payments_off');
  if (payer.isPro) throw new Refusal('already_paid');
  const customer = await customerOf(user, payer);
  // Stripe may know something that did not get here yet.
  const current = await onlyOne(customer);
  if (current) {
    await syncSubscription(current.id);
    // The card failed: what is missing is another card, not another subscription.
    if (current.status === 'past_due') return portal(customer, site);
    throw new Refusal('already_paid');
  }
  const open = await stripe().checkout.sessions.list({ customer, status: 'open', limit: 100 });
  for (const { id, mode } of open.data) {
    if (mode === 'subscription') await stripe().checkout.sessions.expire(id);
  }
  const prices = await stripe().prices.list({ lookup_keys: [LOOKUP[plan]], active: true });
  const [price] = prices.data;
  // What the screen promises and what Stripe charges must be the same number.
  if (price?.unit_amount !== payer.offer[plan]) throw new Error('The price of Pro differs');
  const session = await stripe().checkout.sessions.create({
    mode: 'subscription',
    customer,
    client_reference_id: user.id,
    line_items: [{ price: price.id, quantity: 1 }],
    payment_method_collection: 'always',
    // The free days are for the first time.
    subscription_data: payer.hadPro ? {} : { trial_period_days: payer.offer.trialDays },
    locale: 'pt-BR',
    adaptive_pricing: { enabled: false },
    integration_identifier: 'zella_pro_qhwmtkvb',
    success_url: `${site}/pro?paid=1`,
    cancel_url: `${site}/pro`,
  });
  await call('save_checkout', { person: user.id, session: session.id });
  return session.url!;
}

async function buySeat(
  { user, db }: Awaited<ReturnType<typeof personOf>>,
  site: string,
  event: string,
  lot: string,
): Promise<string> {
  for (let turn = 0; turn < 3; turn++) {
    const seat = await call<Seat>('reserve_seat', { event, lot }, db);
    if (seat.isOver) {
      // Closes the old page and hears how it ended, before the seat goes to anybody.
      await finishPage(seat.order, seat.session ?? null);
      continue;
    }
    if (seat.session) {
      const page = await stripe().checkout.sessions.retrieve(seat.session);
      if (page.status === 'open' && page.url) return page.url;
      if (page.status === 'complete') throw new Refusal('already_paid');
      await syncSession(seat.session, seat.order);
      continue;
    }
    try {
      const session = await stripe().checkout.sessions.create(
        {
          mode: 'payment',
          client_reference_id: seat.order,
          customer_email: user.email,
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: 'brl',
                unit_amount: seat.priceCents,
                product_data: { name: `Inscrição: ${seat.eventName}` },
              },
            },
          ],
          // Separate charges and transfers: the money waits for the event before it goes.
          payment_intent_data: { transfer_group: seat.order, metadata: { order: seat.order } },
          // A Pix can end after the seat went back: then it is confirmed if there is still one, or returned.
          ...(seat.allowsPix
            ? { payment_method_options: { pix: { expires_after_seconds: 1200 } } }
            : { excluded_payment_method_types: ['pix' as const] }),
          custom_text: {
            submit: {
              message:
                'Você pode pedir o dinheiro de volta até 48 horas antes do evento, ou em até 7 dias da compra se ele ainda não começou.',
            },
          },
          expires_at: seat.expiresAt,
          locale: 'pt-BR',
          adaptive_pricing: { enabled: false },
          integration_identifier: 'zella_event_rjxnpdfa',
          success_url: `${site}/event/${event}?paid=1`,
          cancel_url: `${site}/event/${event}`,
        },
        { idempotencyKey: `order-${seat.order}` },
      );
      await call('attach_session', { order_: seat.order, session: session.id });
      return session.url!;
    } catch (error) {
      // No page was made, so nobody can pay for it: the seat goes back at once.
      if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) throw error;
      await settle(seat.order, 'expired');
      if (turn > 0) throw error;
    }
  }
  throw new Refusal('unknown', 500);
}

async function sell(user: User, site: string): Promise<{ url?: string; ready: boolean }> {
  const payer = await call<Payer>('payer', { person: user.id });
  let account = payer.seller;
  if (!account) {
    const made = await stripe().v2.core.accounts.create(
      {
        contact_email: user.email!,
        dashboard: 'express',
        identity: { country: 'br' },
        defaults: {
          currency: 'brl',
          responsibilities: { fees_collector: 'application', losses_collector: 'application' },
        },
        configuration: {
          recipient: {
            capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
          },
        },
        metadata: { person: user.id },
      },
      { idempotencyKey: await keyFor('seller', user) },
    );
    account = await call<string>('save_seller', {
      person: user.id,
      account: made.id,
      ready: false,
    });
  }
  if (await syncSeller(user.id, account)) return { ready: true };
  const link = await stripe().v2.core.accountLinks.create({
    account,
    use_case: {
      type: 'account_onboarding',
      account_onboarding: {
        refresh_url: `${site}/sell`,
        return_url: `${site}/sell?back=1`,
      },
    },
  });
  return { ready: false, url: link.url };
}

async function act(request: Request): Promise<unknown> {
  const person = await personOf(request);
  const { user, db } = person;
  const site = siteOf(request);
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  await call('pay_door', { buying: ['subscribe', 'seat', 'sell'].includes(`${body.action}`) }, db);
  switch (body.action) {
    case 'subscribe':
      return { url: await subscribe(user, site, body.plan) };
    case 'seat':
      return { url: await buySeat(person, site, ids(body.event), ids(body.lot)) };
    case 'portal': {
      const { customer } = await call<Payer>('payer', { person: user.id });
      if (!customer) throw new Refusal('not_found');
      return { url: await portal(customer, site) };
    }
    // Asks Stripe again, for who paid and does not see it.
    case 'restore': {
      const { customer } = await call<Payer>('payer', { person: user.id });
      const current = customer ? await onlyOne(customer) : undefined;
      if (current) await syncSubscription(current.id);
      return { isPro: (await call<Payer>('payer', { person: user.id })).isPro };
    }
    case 'refund': {
      const order = await call<string>('ask_refund', { event: ids(body.event) }, db);
      // If Stripe is out, the hourly check does it.
      await refund(order).catch((error) => console.error(`refund: ${error.code ?? error}`));
      return { asked: true };
    }
    case 'sell':
      return sell(user, site);
    default:
      throw new Refusal('invalid');
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsFor(request) });
  if (request.method !== 'POST') return answer(request, 405, { error: 'not_allowed' });
  try {
    return answer(request, 200, await act(request));
  } catch (error) {
    if (error instanceof Refusal) return answer(request, error.status, { error: error.code });
    // The kind of failure, never the data of who was paying.
    console.error(
      error instanceof Stripe.errors.StripeError ? (error.code ?? error.type) : String(error),
    );
    return answer(request, 502, { error: 'unknown' });
  }
});
