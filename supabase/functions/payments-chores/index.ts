// Every hour, and when an event is cancelled: gives back what must go back, pays who organized,
// and looks again at Stripe and at the stores for whatever may have been missed.
import { call, isCron } from '../_shared/admin.ts';
import { syncStores } from '../_shared/stores.ts';
import {
  finishPage,
  payOut,
  refund,
  syncCheckout,
  syncSeller,
  syncSubscription,
  takeBack,
  type Payout,
} from '../_shared/stripe.ts';

interface Chores {
  refunds: { order: string }[];
  reversals: string[];
  transfers: Payout[];
  stuck: { order: string; session: string | null }[];
  checkouts: string[];
  subscriptions: string[];
  stores: string[];
  sellers: { person: string; account: string }[];
}
const AT_ONCE = 5;
/** The server ends a function that takes too long. What is left stays in the list. */
const TIME_MS = 100_000;

Deno.serve(async (request) => {
  if (!(await isCron(request))) return Response.json({ error: 'not_allowed' }, { status: 403 });
  const end = Date.now() + TIME_MS;

  /** One that fails does not stop the others. */
  async function each<T>(name: string, items: T[], work: (item: T) => Promise<unknown>) {
    let done = 0;
    let failed = 0;
    for (let i = 0; i < items.length && Date.now() < end; i += AT_ONCE) {
      const results = await Promise.allSettled(items.slice(i, i + AT_ONCE).map(work));
      for (const result of results) {
        if (result.status === 'fulfilled') done++;
        else {
          failed++;
          const error = result.reason as { code?: string };
          console.error(`${name}: ${error.code ?? String(error)}`);
        }
      }
    }
    return { done, failed };
  }

  const chores = await call<Chores>('payment_chores');
  const stores = Deno.env.get('REVENUECAT_SECRET_KEY')
    ? await each('store', chores.stores, syncStores)
    : null;
  if (!Deno.env.get('STRIPE_SECRET_KEY')) return Response.json({ off: true, stores });

  // First what is owed to people.
  const stuck = await each('stuck', chores.stuck, (x) => finishPage(x.order, x.session));
  const reversals = await each('reversal', chores.reversals, takeBack);
  const refunds = await each('refund', chores.refunds, (x) => refund(x.order));
  // A big event does not wait an hour for each hundred people.
  let last = refunds;
  while (last.done > 0 && last.done + last.failed === 100 && Date.now() < end) {
    last = await each('refund', (await call<Chores>('payment_chores')).refunds, (x) =>
      refund(x.order),
    );
    refunds.done += last.done;
    refunds.failed += last.failed;
  }
  return Response.json({
    stuck,
    reversals,
    refunds,
    transfers: await each('transfer', chores.transfers, payOut),
    checkouts: await each('checkout', chores.checkouts, syncCheckout),
    subscriptions: await each('subscription', chores.subscriptions, syncSubscription),
    sellers: await each('seller', chores.sellers, (x) => syncSeller(x.person, x.account)),
    stores,
  });
});
