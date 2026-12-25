// Every hour, and when an event is cancelled: gives back what must go back, pays who organized,
// and looks again at Stripe for whatever may have been missed.
import { call, isCron } from '../_shared/admin.ts';
import {
  payOut,
  refund,
  settle,
  stripe,
  syncSeller,
  syncSession,
  syncSubscription,
} from '../_shared/stripe.ts';

interface Chores {
  refunds: { order: string; paymentIntent: string }[];
  transfers: { order: string; charge: string; account: string; cents: number }[];
  stuck: { order: string; session: string | null }[];
  subscriptions: string[];
  sellers: { person: string; account: string }[];
}

/** One that fails does not stop the others: it stays in the list for the next time. */
async function each<T>(name: string, items: T[], work: (item: T) => Promise<unknown>) {
  let done = 0;
  for (const item of items) {
    try {
      await work(item);
      done++;
    } catch (error) {
      console.error(`${name}: ${(error as { code?: string }).code ?? String(error)}`);
    }
  }
  return { done, failed: items.length - done };
}

async function finishPage({ order, session }: Chores['stuck'][number]) {
  if (!session) return settle(order, 'expired');
  const page = await stripe().checkout.sessions.retrieve(session);
  if (page.status === 'open') await stripe().checkout.sessions.expire(session);
  await syncSession(session, order);
}

Deno.serve(async (request) => {
  if (!(await isCron(request))) return Response.json({ error: 'not_allowed' }, { status: 403 });
  if (!Deno.env.get('STRIPE_SECRET_KEY')) return Response.json({ off: true });
  const chores = await call<Chores>('payment_chores');
  return Response.json({
    stuck: await each('stuck', chores.stuck, finishPage),
    refunds: await each('refund', chores.refunds, (x) => refund(x.order, x.paymentIntent)),
    transfers: await each('transfer', chores.transfers, (x) =>
      payOut(x.order, x.charge, x.account, x.cents),
    ),
    subscriptions: await each('subscription', chores.subscriptions, syncSubscription),
    sellers: await each('seller', chores.sellers, (x) => syncSeller(x.person, x.account)),
  });
});
