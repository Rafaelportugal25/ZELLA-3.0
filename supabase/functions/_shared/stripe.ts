// Everything that talks to Stripe. What decides access is always read again from Stripe, never
// taken from the text of a notice: notices repeat, get lost and arrive out of order.
import Stripe from 'npm:stripe@23.4.0';

import { call, Refusal } from './admin.ts';
import { fetchOf, isKept, isOn } from './keys.ts';

const key = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
export const isStripeOn = isOn('stripe', key);
/** Real money only with a second switch, that Rafael turns on. */
export const isLive = Deno.env.get('STRIPE_LIVE') === 'on';
/** Only for the tests: another address in place of Stripe. */
const stand = Deno.env.get('STRIPE_API');
const at = stand ? new URL(stand) : null;

const toStripe = fetchOf('stripe');
const send = (url: string | URL | Request, init?: RequestInit) => {
  const headers = new Headers(init?.headers);
  if (isLive) headers.set('x-stripe-live', 'on');
  return toStripe(url, { ...init, headers });
};

let client: Stripe | undefined;
export function stripe(): Stripe {
  if (!isStripeOn) throw new Refusal('payments_off');
  // The Worker checks the same for the key that it keeps: `x-stripe-live`.
  if (/_live_/.test(key) && !isLive) throw new Error('A live key without STRIPE_LIVE');
  return (client ??= new Stripe(isKept('stripe') ? 'kept' : key, {
    apiVersion: '2026-12-16.endive',
    maxNetworkRetries: 2,
    timeout: 15_000,
    httpClient: Stripe.createFetchHttpClient(send),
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
  if (next === 'refund') await refund(order);
  if (next === 'reverse') await takeBack(order);
  // The dispute ended while the money was coming back: if it did, it is sent again.
  if (next === 'recheck' && !(await standing(order)).length) {
    await call('clear_transfer', { order_: order });
  }
  if (next.startsWith('close:')) {
    // Already closed, or paid in this same moment: then its own notice gives it back.
    await stripe()
      .checkout.sessions.expire(next.slice(6))
      .catch(() => undefined);
  }
}

/**
 * Runs something that moves money. After a clear no of Stripe, the next try needs a new key, or it
 * would hear the same no for a day. After a silence the key stays, so nothing happens twice.
 */
async function attempt<T>(order: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      await call('note_attempt', { order_: order });
    }
    throw error;
  }
}

/** Gives the money of an order back, if the database still wants it. It is done when Stripe says so. */
export async function refund(order: string): Promise<void> {
  const wanted = await call<{ paymentIntent: string; attempt: number } | null>('refund_of', {
    order_: order,
  });
  if (!wanted) return;
  const { paymentIntent, attempt: turn } = wanted;
  if (await syncRefund(order, paymentIntent)) return;
  const made = await attempt(order, () =>
    stripe().refunds.create(
      { payment_intent: paymentIntent },
      { idempotencyKey: `refund-${order}-${turn}` },
    ),
  );
  if (made.status === 'succeeded') await settle(order, 'refunded', paymentIntent);
  if (made.status === 'failed' || made.status === 'canceled') await settle(order, 'refund_failed');
}

/** Whether a refund is done or on its way. A Pix can take a while, and can fail. */
export async function syncRefund(order: string, paymentIntent: string): Promise<boolean> {
  const { data } = await stripe().refunds.list({ payment_intent: paymentIntent, limit: 100 });
  const intent = await stripe().paymentIntents.retrieve(paymentIntent, {
    expand: ['latest_charge'],
  });
  const isAll = (intent.latest_charge as Stripe.Charge | null)?.refunded === true;
  if (isAll && data.every(({ status }) => status !== 'pending' && status !== 'requires_action')) {
    await settle(order, 'refunded', paymentIntent);
    return true;
  }
  return data.some(({ status }) => status === 'pending' || status === 'requires_action');
}

const standing = async (order: string) =>
  (await stripe().transfers.list({ transfer_group: order, limit: 100 })).data.filter(
    ({ reversed }) => !reversed,
  );

export interface Payout {
  order: string;
  charge: string;
  account: string;
  cents: number;
  attempt: number;
}
/** Sends to who organizes what is theirs. The 10% stays, and so do the costs of the payment. */
export async function payOut({ order, charge, account, cents, attempt: turn }: Payout) {
  // The list is from some minutes ago: a dispute may have come since.
  if (!(await call<boolean>('claim_transfer', { order_: order }))) return;
  const sent = await stripe().transfers.list({ transfer_group: order, limit: 100 });
  const transfer =
    sent.data.find(({ reversed }) => !reversed) ??
    (await attempt(order, () =>
      stripe().transfers.create(
        {
          amount: cents,
          currency: 'brl',
          destination: account,
          source_transaction: charge,
          transfer_group: order,
        },
        { idempotencyKey: `transfer-${order}-${sent.data.length}-${turn}` },
      ),
    ));
  // It changed while the money was leaving.
  if (await call<boolean>('save_transfer', { order_: order, transfer: transfer.id })) {
    await takeBack(order);
  }
}

/** The database forgets the transfer only after all of it came back. */
export async function takeBack(order: string) {
  for (const { id } of await standing(order)) {
    // Asked again after an error, Stripe refuses to reverse twice, so no fixed key is needed.
    await attempt(order, () => stripe().transfers.createReversal(id));
  }
  await call('clear_transfer', { order_: order });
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

/** Closes a page whose time is over, and hears how it ended. */
export async function finishPage(order: string, session: string | null): Promise<void> {
  if (!session) return settle(order, 'expired');
  const page = await stripe().checkout.sessions.retrieve(session);
  if (page.status === 'open') await stripe().checkout.sessions.expire(session);
  await syncSession(session, order);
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
  // Only these hold the money: a question of the bank (`warning_…`) does not.
  const isHeld = dispute?.status === 'needs_response' || dispute?.status === 'under_review';
  const { order } = await call<{ order: string | null }>('find_payment', {
    payment_intent: intent,
  });
  if (order) {
    if (isLost) return settle(order, 'refunded', intent, id);
    if (charge.refunded) return void (await syncRefund(order, intent));
    if (dispute) return settle(order, isHeld ? 'disputed' : 'dispute_won', intent, id);
    return;
  }
  if (!charge.refunded && !dispute) return;
  // The month that gives access was given back: the access ends with it.
  const paid = await stripe().invoicePayments.list({
    payment: { type: 'payment_intent', payment_intent: intent },
    expand: ['data.invoice'],
  });
  const invoice = paid.data[0]?.invoice as Stripe.Invoice | undefined;
  const subscription = idOf(invoice?.parent?.subscription_details?.subscription);
  if (!invoice || !subscription) return;
  const now = await stripe().subscriptions.retrieve(subscription);
  const isThisMonth = idOf(now.latest_invoice) === invoice.id;
  // While the bank decides there is no access, but the subscription is not thrown away.
  if (!isHeld || isThisMonth) {
    await call('hold_entitlement', { external_id: subscription, is_held: isHeld });
  }
  if ((charge.refunded || isLost) && isThisMonth && now.status !== 'canceled') {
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

/** A page of Pro, for when its notice was lost. */
export async function syncCheckout(id: string): Promise<void> {
  const session = await stripe().checkout.sessions.retrieve(id);
  if (session.status === 'open') return;
  const customer = idOf(session.customer);
  if (session.status === 'complete' && customer) {
    await onlyOne(customer);
    const subscription = idOf(session.subscription);
    if (subscription) await syncSubscription(subscription);
  }
  await call('close_checkout', { session: id });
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
