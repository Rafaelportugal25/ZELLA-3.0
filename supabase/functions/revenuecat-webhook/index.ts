// Subscriptions bought at the App Store and at Google Play, told by RevenueCat. As with Stripe, the
// notice only says whose subscription to look at.
import { call } from '../_shared/admin.ts';
import { fieldsOf } from '../_shared/http.ts';
import { isKept, isOn, isTrue } from '../_shared/keys.ts';
import { areStoresOn, syncStores } from '../_shared/stores.ts';

const password = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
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
  if (isKept('revenuecat')) return await isTrue('revenuecat', given);
  const digest = async (text: string) =>
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const [a, b] = await Promise.all([digest(given), digest(password)]);
  return a.reduce((diff, byte, i) => diff | (byte ^ b[i]), 0) === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return Response.json({ error: 'not_allowed' }, { status: 405 });
  if (!areStoresOn || !isOn('revenuecat', password))
    return Response.json({ error: 'payments_off' }, { status: 503 });
  if (!(await isRightPassword(request.headers.get('authorization') ?? ''))) {
    return Response.json({ error: 'not_allowed' }, { status: 401 });
  }
  const { event } = (await fieldsOf(request)) as Notice;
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
      for (const person of people) await syncStores(person);
      await call('finish_payment_event', notice);
    }
    return Response.json({ received: true, isNew });
  } catch (error) {
    console.error(`${event.type}: ${String(error)}`);
    await call('finish_payment_event', { ...notice, error: String(error) }).catch(() => undefined);
    return Response.json({ error: 'unknown' }, { status: 500 });
  }
});
