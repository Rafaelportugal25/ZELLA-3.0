// Everything that talks to Stripe. What decides access is always read again from Stripe, never
// taken from the text of a notice: notices repeat, get lost and arrive out of order.
import Stripe from 'npm:stripe@23.4.0';

import { call, Refusal } from './admin.ts';

const key = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
/** Real money only with a second switch, that Rafael turns on. */
export const isLive = Deno.env.get('STRIPE_LIVE') === 'on';
/** Only for the tests: another address in place of Stripe. */
const stand = Deno.env.get('STRIPE_API');
const at = stand ? new URL(stand) : null;

let client: Stripe | undefined;
export function stripe(): Stripe {
  if (!key) throw new Refusal('payments_off');
  if (/_live_/.test(key) && !isLive) throw new Error('A live key without STRIPE_LIVE');
  return (client ??= new Stripe(key, {
    apiVersion: '2026-12-16.endive',
    maxNetworkRetries: 2,
    timeout: 15_000,
    httpClient: Stripe.createFetchHttpClient(),
    ...(at && { host: at.hostname, port: at.port, protocol: 'http' as const }),
  }));
}

const idOf = (item: string | { id: string } | null | undefined) =>
  typeof item === 'string' ? item : item?.id;
const date = (seconds: number) => new Date(seconds * 1000).toISOString();

/* ---------- Events ---------- */

type News = 'processing' | 'paid' | 'expired' | 'failed' | 'disputed' | 'dispute_won' | 'refunded';

/** Tells the database, and does what it asks back. */
export async function settle(
  order: string,
  news: News | 'refund_failed',
  paymentIntent?: string,
  charge?: string,
): Promise<void> {
  const next = await call<string>('settle_order', {
    order_: order,
    news,
    payment_intent: paymentIntent ?? null,
    charge: charge ?? null,
  });
  if (next === 'refund' && paymentIntent) await refund(order, paymentIntent);
  if (next === 'reverse') await takeBack(order);
}

export async function refund(order: string, paymentIntent: string): Promise<void> {
  const intent = await stripe().paymentIntents.retrieve(paymentIntent, {
    expand: ['latest_charge'],
  });
  const charge = intent.latest_charge as Stripe.Charge | null;
  if (!charge?.refunded) {
    // The same key for the same order: asked twice, it is given back once.
    const made = await stripe().refunds.create(
      { payment_intent: paymentIntent },
      { idempotencyKey: `refund-${order}` },
    );
    if (made.status === 'failed' || made.status === 'canceled')
      return settle(order, 'refund_failed');
  }
  await settle(order, 'refunded', paymentIntent);
}

/** Sends to who organizes what is theirs. The 10% stays, and so do the costs of the payment. */
export async function payOut(order: string, charge: string, account: string, cents: number) {
  const sent = await stripe().transfers.list({ transfer_group: order, limit: 100 });
  const standing = sent.data.find((transfer) => !transfer.reversed);
  const transfer =
    standing ??
    (await stripe().transfers.create(
      {
        amount: cents,
        currency: 'brl',
        destination: account,
        source_transaction: charge,
        transfer_group: order,
      },
      { idempotencyKey: `transfer-${order}-${sent.data.length}` },
    ));
  await call('save_transfer', { order_: order, transfer: transfer.id });
}

async function takeBack(order: string) {
  const sent = await stripe().transfers.list({ transfer_group: order, limit: 100 });
  for (const transfer of sent.data.filter(({ reversed }) => !reversed)) {
    await stripe().transfers.createReversal(
      transfer.id,
      {},
      { idempotencyKey: `reverse-${transfer.id}` },
    );
  }
}

/** Reads the payment page at Stripe and moves the order to what it says. */
export async function syncSession(id: string, order?: string): Promise<void> {
  const session = await stripe().checkout.sessions.retrieve(id, {
    expand: ['payment_intent.latest_charge'],
  });
  const found = await call<{ order: string | null }>('find_payment', { session: id });
  // The page may be paid before its number is written here.
  const mine = order ?? found.order ?? session.client_reference_id;
  if (!mine) return;
  const intent = session.payment_intent as Stripe.PaymentIntent | null;
  const news: News | null =
    session.payment_status === 'paid'
      ? 'paid'
      : session.status === 'expired'
        ? 'expired'
        : session.status !== 'complete'
          ? null
          : intent?.status === 'processing' || intent?.status === 'requires_action'
            ? 'processing'
            : 'failed';
  if (news) await settle(mine, news, intent?.id, idOf(intent?.latest_charge));
}

/** Money that went back, or that the bank holds. Of an event, or of a subscription. */
export async function syncCharge(id: string): Promise<void> {
  const charge = await stripe().charges.retrieve(id);
  const intent = idOf(charge.payment_intent);
  if (!intent) return;
  const dispute = charge.disputed
    ? (await stripe().disputes.list({ charge: id, limit: 1 })).data[0]
    : undefined;
  const isLost = dispute?.status === 'lost';
  // A question of the bank that never became a dispute does not take the money.
  const isWon = dispute?.status === 'won' || dispute?.status === 'warning_closed';
  const { order } = await call<{ order: string | null }>('find_payment', {
    payment_intent: intent,
  });
  if (order) {
    if (charge.refunded || isLost) return settle(order, 'refunded', intent, id);
    if (dispute) return settle(order, isWon ? 'dispute_won' : 'disputed', intent, id);
    return;
  }
  if (!charge.refunded && (!dispute || isWon)) return;
  // The month that gives access was given back: the access ends with it.
  const paid = await stripe().invoicePayments.list({
    payment: { type: 'payment_intent', payment_intent: intent },
    expand: ['data.invoice'],
  });
  const invoice = paid.data[0]?.invoice as Stripe.Invoice | undefined;
  const subscription = idOf(invoice?.parent?.subscription_details?.subscription);
  if (!invoice || !subscription) return;
  const now = await stripe().subscriptions.retrieve(subscription);
  if (idOf(now.latest_invoice) === invoice.id && now.status !== 'canceled') {
    await stripe().subscriptions.cancel(subscription);
  }
  await syncSubscription(subscription);
}

/* ---------- Pro ---------- */

const LIVE = ['active', 'trialing', 'past_due'];
/** A card that failed gets some days to be fixed. */
const GRACE_SEC = 3 * 24 * 60 * 60;

/** Writes here the subscription as Stripe has it at this moment. */
export async function syncSubscription(id: string): Promise<void> {
  const seenAt = new Date().toISOString();
  const now = await stripe().subscriptions.retrieve(id);
  const { person } = await call<{ person: string | null }>('find_payment', {
    customer: idOf(now.customer),
  });
  if (!person) return;
  const [item] = now.items.data;
  await call('save_entitlement', {
    person,
    provider: 'stripe',
    external_id: now.id,
    status: now.status,
    is_active: LIVE.includes(now.status),
    plan: item.price.recurring?.interval === 'year' ? 'yearly' : 'monthly',
    period_end: date(
      now.status === 'past_due' ? item.current_period_start + GRACE_SEC : item.current_period_end,
    ),
    cancel_at_period_end: now.cancel_at_period_end || now.cancel_at !== null,
    seen_at: seenAt,
  });
}

/** Two pages paid at the same time: the older subscription stays, and the other is given back. */
export async function onlyOne(customer: string): Promise<Stripe.Subscription | undefined> {
  const all = await stripe().subscriptions.list({ customer, status: 'all', limit: 100 });
  const [first, ...others] = all.data
    .filter(({ status }) => LIVE.includes(status))
    .sort((a, b) => a.created - b.created);
  for (const extra of others) {
    const paid = await stripe().invoicePayments.list({
      invoice: idOf(extra.latest_invoice)!,
      status: 'paid',
    });
    for (const { payment } of paid.data) {
      const intent = idOf(payment.payment_intent);
      if (intent) {
        await stripe().refunds.create(
          { payment_intent: intent },
          { idempotencyKey: `extra-${intent}` },
        );
      }
    }
    await stripe().subscriptions.cancel(extra.id);
    await syncSubscription(extra.id);
  }
  return first;
}

/* ---------- Who organizes ---------- */

/** Whether Stripe already lets the money go to this account. */
export async function syncSeller(person: string, account: string): Promise<boolean> {
  const now = await stripe().v2.core.accounts.retrieve(account, {
    include: ['configuration.recipient'],
  });
  const ready =
    now.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status ===
    'active';
  await call('save_seller', { person, account, ready });
  return ready;
}
