// Subscriptions bought at the App Store and at Google Play, told by RevenueCat. As with Stripe, the
// notice only says whose subscription to look at.
import { call } from '../_shared/admin.ts';

const password = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
const key = Deno.env.get('REVENUECAT_SECRET_KEY') ?? '';
const api = Deno.env.get('REVENUECAT_API') ?? 'https://api.revenuecat.com';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const STORES = {
  app_store: 'app_store',
  mac_app_store: 'app_store',
  play_store: 'play_store',
} as const;
/** Purchases of the test areas of the stores count only while the app is not on sale. */
const allowsSandbox = Deno.env.get('REVENUECAT_SANDBOX') === 'on';

interface Subscription {
  store: string;
  expires_date: string | null;
  grace_period_expires_date?: string | null;
  unsubscribe_detected_at: string | null;
  refunded_at?: string | null;
  is_sandbox: boolean;
  original_purchase_date: string;
}
interface Notice {
  event?: {
    id?: string;
    type?: string;
    app_user_id?: string;
    transferred_from?: string[];
    transferred_to?: string[];
  };
}

/** Compared in the same time whatever the difference. */
async function isRightPassword(given: string) {
  const digest = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [a, b] = await Promise.all([digest(given), digest(password)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

async function sync(person: string) {
  const seen_at = new Date().toISOString();
  const response = await fetch(`${api}/v1/subscribers/${person}`, {
    headers: { Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`RevenueCat ${response.status}`);
  const { subscriber } = (await response.json()) as {
    subscriber: { subscriptions: Record<string, Subscription> };
  };
  const found = new Map<string, [string, Subscription]>();
  for (const [product, item] of Object.entries(subscriber.subscriptions)) {
    const store = STORES[item.store as keyof typeof STORES];
    if (!store || (item.is_sandbox && !allowsSandbox)) continue;
    const best = found.get(store)?.[1];
    // One line for each store: the one that lasts longer.
    if (!best || (item.expires_date ?? '') > (best.expires_date ?? ''))
      found.set(store, [product, item]);
  }
  for (const store of ['app_store', 'play_store']) {
    const [product, item] = found.get(store) ?? [];
    const until = item ? (item.grace_period_expires_date ?? item.expires_date) : null;
    const isActive = !!until && Date.parse(until) > Date.now() && !item?.refunded_at;
    // Also when it is gone: a purchase that moved to another account leaves this one.
    await call('save_entitlement', {
      person,
      provider: store,
      external_id: `${store}:${person}`,
      status: isActive ? 'active' : 'expired',
      is_active: isActive,
      plan: /year|anual/i.test(product ?? '') ? 'yearly' : 'monthly',
      period_end: until ?? seen_at,
      cancel_at_period_end: !!item?.unsubscribe_detected_at,
      seen_at,
    });
  }
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return Response.json({ error: 'not_allowed' }, { status: 405 });
  if (!password || !key) return Response.json({ error: 'payments_off' }, { status: 503 });
  if (!(await isRightPassword(request.headers.get('authorization') ?? ''))) {
    return Response.json({ error: 'not_allowed' }, { status: 401 });
  }
  const { event } = (await request.json().catch(() => ({}))) as Notice;
  if (!event?.id || !event.type) return Response.json({ error: 'invalid' }, { status: 400 });
  const notice = { provider: 'revenuecat', id: event.id };
  try {
    const isNew = await call<boolean>('take_payment_event', { ...notice, type: event.type });
    if (isNew) {
      const people = new Set(
        [
          event.app_user_id,
          ...(event.transferred_from ?? []),
          ...(event.transferred_to ?? []),
        ].filter((id): id is string => !!id && UUID.test(id)),
      );
      for (const person of people) await sync(person);
      await call('finish_payment_event', notice);
    }
    return Response.json({ received: true, isNew });
  } catch (error) {
    console.error(`${event.type}: ${String(error)}`);
    await call('finish_payment_event', { ...notice, error: String(error) }).catch(() => undefined);
    return Response.json({ error: 'unknown' }, { status: 500 });
  }
});
