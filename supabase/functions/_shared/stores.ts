import { call } from './admin.ts';
import { fetchOf, isOn } from './keys.ts';

const key = Deno.env.get('REVENUECAT_SECRET_KEY') ?? '';
export const areStoresOn = isOn('revenuecat', key);
const api = Deno.env.get('REVENUECAT_API') ?? 'https://api.revenuecat.com';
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
const endOf = (item: Subscription) => item.grace_period_expires_date ?? item.expires_date ?? '';

/** Writes here what the stores say this person has at this moment. */
export async function syncStores(person: string) {
  const seen_at = new Date().toISOString();
  const response = await fetchOf('revenuecat')(`${api}/v1/subscribers/${person}`, {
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
    // A plan that was given back does not hide the one bought after it.
    if (item.refunded_at) continue;
    const best = found.get(store)?.[1];
    // One line for each store: the one that lasts longer.
    if (!best || endOf(item) > endOf(best)) found.set(store, [product, item]);
  }
  for (const store of ['app_store', 'play_store']) {
    const [product, item] = found.get(store) ?? [];
    const until = item ? endOf(item) : null;
    const isActive = !!until && Date.parse(until) > Date.now();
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
