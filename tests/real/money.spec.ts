import { expect, test } from '@playwright/test';

import {
  approvedSeller,
  bank,
  chores,
  paidEvent,
  payments,
  person,
  rpc,
  sessionOf,
  value,
  vault,
  type Person,
} from './bank';
import { sql } from './world';

/* The money, through the same functions that the app calls, against a pretend Stripe. */

test.beforeAll(() => {
  sql(`update app.settings set value = 'true' where key in ('pro_open', 'paid_events')`);
});
test.afterAll(() => {
  sql(`update app.settings set value = 'false' where key in ('pro_open', 'paid_events')`);
});

const orderOf = (who: Person, event: string) =>
  value(
    `select state from public.event_orders where user_id = '${who.id}' and event_id = '${event}' order by created_at desc limit 1`,
  );
const isGoing = (who: Person, event: string) =>
  value(
    `select count(*) from public.event_rsvps where user_id = '${who.id}' and event_id = '${event}'`,
  ) === '1';
const taken = (lot: string) => value(`select taken from public.event_lots where id = '${lot}'`);

test('fifty people and one seat: one registration', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 1);
  const crowd = await Promise.all(Array.from({ length: 50 }, (_, i) => person(`P${i}`)));
  const answers = await Promise.all(
    crowd.map((who) => payments(who, { action: 'seat', event, lot })),
  );
  const pages = answers.filter(({ url }) => url);
  expect(pages).toHaveLength(1);
  expect(answers.filter(({ error }) => error === 'sold_out')).toHaveLength(49);
  const winner = crowd[answers.indexOf(pages[0])];
  await bank('pay', { session: sessionOf(pages[0].url), how: 'card' });
  expect(orderOf(winner, event)).toBe('paid');
  expect(value(`select count(*) from public.event_rsvps where event_id = '${event}'`)).toBe('2');
  expect(taken(lot)).toBe('1');
});

test('the same notice three times has one effect, and only Stripe is believed', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const ana = await person('Ana');
  const session = sessionOf((await payments(ana, { action: 'seat', event, lot })).url);
  // Asking again gives the same page, not another seat.
  expect(sessionOf((await payments(ana, { action: 'seat', event, lot })).url)).toBe(session);
  expect(taken(lot)).toBe('1');

  // Nobody pays: a notice that says so does not change it.
  const lie = { id: session, mode: 'payment', payment_status: 'paid', status: 'complete' };
  await bank('tell', { type: 'checkout.session.completed', object: lie });
  expect(orderOf(ana, event)).toBe('reserved');
  // Without the signature of Stripe it does not even get in.
  const forged = await fetch('http://127.0.0.1:54321/functions/v1/stripe-webhook', {
    method: 'POST',
    headers: { 'stripe-signature': 't=1,v1=00' },
    body: JSON.stringify({
      id: 'evt_x',
      type: 'checkout.session.completed',
      data: { object: lie },
    }),
  });
  expect(forged.status).toBe(400);

  await bank('pay', { session, how: 'card' });
  const again = { type: 'checkout.session.completed', object: lie, eventId: `evt_same_${session}` };
  const results = await Promise.all([
    bank('tell', again),
    bank('tell', again),
    bank('tell', again),
  ]);
  expect(results.every(({ status }) => status === 200)).toBe(true);
  expect(await bank('tell', again)).toMatchObject({ body: { isNew: false } });
  expect(taken(lot)).toBe('1');
  expect(
    value(
      `select count(*) from public.notifications where user_id = '${ana.id}' and group_key like 'order:%'`,
    ),
  ).toBe('1');
  // An old notice that arrives late does not undo the payment.
  await bank('tell', {
    type: 'checkout.session.expired',
    object: { id: session, mode: 'payment' },
  });
  expect(orderOf(ana, event)).toBe('paid');
  expect(await payments(ana, { action: 'seat', event, lot })).toEqual({ error: 'already_paid' });
});

test('a page nobody pays gives the seat back, and a Pix waits', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 1);
  const [ana, bia, caio] = await Promise.all([person('Ana'), person('Bia'), person('Caio')]);
  const first = sessionOf((await payments(ana, { action: 'seat', event, lot })).url);
  expect(await payments(bia, { action: 'seat', event, lot })).toEqual({ error: 'sold_out' });
  await bank('expire', { session: first });
  expect([orderOf(ana, event), taken(lot)]).toEqual(['expired', '0']);

  const pix = sessionOf((await payments(bia, { action: 'seat', event, lot })).url);
  await bank('pay', { session: pix, how: 'pix' });
  expect([orderOf(bia, event), isGoing(bia, event)]).toEqual(['processing', false]);
  await bank('pix', { session: pix, ok: false });
  expect([orderOf(bia, event), taken(lot)]).toEqual(['failed', '0']);

  const good = sessionOf((await payments(caio, { action: 'seat', event, lot })).url);
  await bank('pay', { session: good, how: 'pix' });
  await bank('pix', { session: good, ok: true });
  expect([orderOf(caio, event), isGoing(caio, event), taken(lot)]).toEqual(['paid', true, '1']);
});

test('money that arrives without a seat goes back by itself', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 1);
  const [ana, bia] = await Promise.all([person('Ana'), person('Bia')]);
  const late = sessionOf((await payments(ana, { action: 'seat', event, lot })).url);
  // The bank says yes only after the seat was given to somebody else.
  await bank('pay', { session: late, how: 'pix' });
  sql(
    `update public.event_orders set state = 'expired', holds_seat = false where user_id = '${ana.id}'; update public.event_lots set taken = 0 where id = '${lot}'`,
  );
  await bank('pay', {
    session: sessionOf((await payments(bia, { action: 'seat', event, lot })).url),
    how: 'card',
  });
  await bank('pix', { session: late, ok: true });
  expect([orderOf(bia, event), orderOf(ana, event)]).toEqual(['paid', 'refunded']);
  expect([isGoing(ana, event), taken(lot)]).toEqual([false, '1']);
  const { charges } = await vault();
  expect(charges.at(-1)).toMatchObject({ refunded: false });
  expect(charges.at(-2)).toMatchObject({ refunded: true });
});

test('giving up, a cancelled event and a dispute', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const crowd = await Promise.all(['Ana', 'Bia', 'Caio', 'Duda'].map(person));
  const [ana, bia, caio, duda] = crowd;
  for (const who of crowd) {
    await bank('pay', {
      session: sessionOf((await payments(who, { action: 'seat', event, lot })).url),
      how: 'card',
    });
  }
  // Ana gives up. The refund is asked once, however many taps.
  await Promise.all([1, 2, 3].map(() => payments(ana, { action: 'refund', event })));
  expect([orderOf(ana, event), isGoing(ana, event), taken(lot)]).toEqual(['refunded', false, '3']);
  // Somebody else cannot ask it for her.
  expect(await payments(ana, { action: 'refund', event })).toEqual({ error: 'not_found' });

  // The bank of Caio holds the money: he is out until it decides.
  const chargeOf = (who: Person) =>
    value(`select stripe_charge_id from public.event_orders where user_id = '${who.id}'`);
  await bank('dispute', { charge: chargeOf(caio), status: 'needs_response' });
  expect(orderOf(caio, event)).toBe('disputed');
  await bank('dispute', { charge: chargeOf(caio), status: 'won' });
  expect(orderOf(caio, event)).toBe('paid');
  await bank('dispute', { charge: chargeOf(duda), status: 'needs_response' });
  await bank('dispute', { charge: chargeOf(duda), status: 'lost' });
  expect([orderOf(duda, event), isGoing(duda, event)]).toEqual(['refunded', false]);

  await rpc(organizer, 'cancel_event', { event });
  await chores();
  expect(orderOf(bia, event)).toBe('refunded');
  expect(orderOf(caio, event)).toBe('refunded');
  const { refunds } = await vault();
  const mine = value(
    `select string_agg(stripe_payment_intent_id, ',') from public.event_orders where event_id = '${event}'`,
  ).split(',');
  expect(refunds.filter((item) => mine.includes(item.payment_intent))).toHaveLength(3);
});

test('who organizes is paid after the event, less the fee, once', async () => {
  const { organizer, account } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5, 80);
  const ana = await person('Ana');
  await bank('pay', {
    session: sessionOf((await payments(ana, { action: 'seat', event, lot })).url),
    how: 'card',
  });
  const sent = async () =>
    (await vault()).transfers.filter(({ destination }) => destination === account);
  await chores();
  expect(await sent()).toHaveLength(0);
  sql(
    `update public.events set starts_at = now() - interval '5 days', ends_at = now() - interval '4 days' where id = '${event}'`,
  );
  await Promise.all([chores(), chores()]);
  await chores();
  expect(await sent()).toMatchObject([{ amount: '7200', reversed: false }]);
  // Too late to give up; and a dispute brings the money back.
  expect(await payments(ana, { action: 'refund', event })).toEqual({ error: 'too_late' });
  const charge = value(
    `select stripe_charge_id from public.event_orders where user_id = '${ana.id}'`,
  );
  await bank('dispute', { charge, status: 'needs_response' });
  expect(await sent()).toMatchObject([{ reversed: true }]);
  await bank('dispute', { charge, status: 'won' });
  await chores();
  expect((await sent()).filter(({ reversed }) => !reversed)).toHaveLength(1);
});

test('only who Stripe approved sells, and the price comes from the server', async () => {
  const organizer = await person('Olga');
  await expect(paidEvent(organizer, 5)).rejects.toThrow('needs_seller');
  const seller = await payments(organizer, { action: 'sell' });
  expect(seller).toMatchObject({ ready: false, url: expect.stringContaining('/onboard/') });
  await expect(paidEvent(organizer, 5)).rejects.toThrow('needs_seller');
  const approved = await approvedSeller('Oto');
  await expect(paidEvent(approved.organizer, 5, 3)).rejects.toThrow('invalid');
  const { event, lot } = await paidEvent(approved.organizer, 5, 80);
  const ana = await person('Ana');
  await payments(ana, { action: 'seat', event, lot, price: 1, priceCents: 1 });
  expect(value(`select price_cents from public.event_orders where user_id = '${ana.id}'`)).toBe(
    '8000',
  );
  // An account with sales does not disappear with the money of others.
  const gone = await fetch('http://127.0.0.1:54321/functions/v1/delete-account', {
    method: 'POST',
    headers: { authorization: `Bearer ${approved.organizer.token}` },
    body: JSON.stringify({ password: 'segredo-forte-81' }),
  });
  expect([gone.status, await gone.json()]).toEqual([409, { error: 'has_sales' }]);
});

test('Pro: starts, ends, fails, and never twice', async () => {
  const [ana, bia] = await Promise.all([person('Ana'), person('Bia')]);
  const isPro = (who: Person) => rpc<boolean>(who, 'is_pro');
  const subscriptionOf = (who: Person) =>
    value(`select external_id from public.entitlements where user_id = '${who.id}'`);
  expect(await payments(ana, { action: 'portal' })).toEqual({ error: 'not_found' });
  expect(await isPro(ana)).toBe(false);
  // Two pages: the second closes the first.
  const old = sessionOf((await payments(ana, { action: 'subscribe', plan: 'monthly' })).url);
  const page = sessionOf((await payments(ana, { action: 'subscribe', plan: 'yearly' })).url);
  expect((await vault()).sessions.find(({ id }) => id === old)?.status).toBe('expired');
  await bank('pay', { session: page, how: 'card' });
  expect(await isPro(ana)).toBe(true);
  expect(await rpc(ana, 'my_subscription')).toMatchObject({
    provider: 'stripe',
    plan: 'yearly',
    status: 'trialing',
    willEnd: false,
  });
  expect(await payments(ana, { action: 'subscribe', plan: 'monthly' })).toEqual({
    error: 'already_paid',
  });
  // Cancelled: it goes until the end of what was paid.
  const id = subscriptionOf(ana);
  await bank('subscription', { id, cancel_at_period_end: true });
  expect(await isPro(ana)).toBe(true);
  expect(await rpc(ana, 'my_subscription')).toMatchObject({ willEnd: true });
  await bank('subscription', { id, status: 'canceled' });
  expect(await isPro(ana)).toBe(false);

  // Back again: the free days were already used.
  expect(await rpc(ana, 'pro_offer')).toMatchObject({ trialDays: 0 });
  await bank('pay', {
    session: sessionOf((await payments(ana, { action: 'subscribe', plan: 'monthly' })).url),
    how: 'card',
  });
  expect(await isPro(ana)).toBe(true);
  expect(
    value(`select status from public.entitlements where user_id = '${ana.id}' and is_active`),
  ).toBe('active');
  // The card stops working: three days to fix it.
  const second = value(
    `select external_id from public.entitlements where user_id = '${ana.id}' and is_active`,
  );
  await bank('subscription', { id: second, status: 'past_due' });
  expect(await isPro(ana)).toBe(true);
  await bank('subscription', {
    id: second,
    period: { current_period_start: Math.floor(Date.now() / 1000) - 5 * 86_400 },
  });
  expect(await isPro(ana)).toBe(false);
  // What is missing is another card, so that is where it leads.
  expect((await payments(ana, { action: 'subscribe', plan: 'monthly' })).url).toContain('/portal/');
  await bank('subscription', {
    id: second,
    status: 'active',
    period: { current_period_start: Math.floor(Date.now() / 1000) },
  });
  expect(await isPro(ana)).toBe(true);
  // The month was given back: the access ends.
  const { charges } = await vault();
  const month = charges.at(-1)!.id;
  // A question of the bank takes nothing. A dispute stops the access until it is decided.
  await bank('dispute', { charge: month, status: 'warning_needs_response' });
  expect(await isPro(ana)).toBe(true);
  await bank('dispute', { charge: month, status: 'needs_response' });
  expect(await isPro(ana)).toBe(false);
  await bank('dispute', { charge: month, status: 'won' });
  expect(await isPro(ana)).toBe(true);
  await bank('dispute', { charge: month, status: 'lost' });
  expect(await isPro(ana)).toBe(false);

  // A purchase in the store of the phone counts the same, and the site does not sell again.
  const store = (subscriptions: unknown) => bank('store', { person: bia.id, subscriptions });
  const tell = async (auth: string, eventId: string) =>
    (
      await fetch('http://127.0.0.1:54321/functions/v1/revenuecat-webhook', {
        method: 'POST',
        headers: { authorization: auth },
        body: JSON.stringify({
          event: { id: eventId, type: 'INITIAL_PURCHASE', app_user_id: bia.id },
        }),
      })
    ).status;
  const purchase = {
    store: 'app_store',
    expires_date: new Date(Date.now() + 86_400_000 * 30).toISOString(),
    unsubscribe_detected_at: null,
    is_sandbox: false,
    original_purchase_date: new Date().toISOString(),
  };
  await store({ zella_pro_monthly: purchase });
  expect(await tell('wrong', `${bia.id}-0`)).toBe(401);
  expect(await isPro(bia)).toBe(false);
  expect(await tell('local', `${bia.id}-1`)).toBe(200);
  expect(await isPro(bia)).toBe(true);
  expect(await payments(bia, { action: 'subscribe', plan: 'monthly' })).toEqual({
    error: 'already_paid',
  });
  // An old plan that was given back does not hide the new one.
  const far = new Date(Date.now() + 86_400_000 * 300).toISOString();
  await store({
    zella_pro_yearly: { ...purchase, expires_date: far, refunded_at: new Date().toISOString() },
    zella_pro_monthly: purchase,
  });
  await tell('local', `${bia.id}-1b`);
  expect(await isPro(bia)).toBe(true);
  await store({ zella_pro_monthly: { ...purchase, refunded_at: new Date().toISOString() } });
  await tell('local', `${bia.id}-2`);
  expect(await isPro(bia)).toBe(false);
});

test('nobody writes their own right, and an account that goes stops paying', async () => {
  const ana = await person('Ana');
  for (const [name, body] of [
    [
      'save_entitlement',
      {
        person: ana.id,
        provider: 'stripe',
        external_id: 'x',
        status: 'active',
        is_active: true,
        plan: 'yearly',
        period_end: '2030-01-01',
        cancel_at_period_end: false,
        seen_at: '2026-01-01',
      },
    ],
    ['settle_order', { order_: ana.id, news: 'paid' }],
    ['payment_chores', {}],
    ['save_seller', { person: ana.id, account: 'acct_x', ready: true }],
  ] as const) {
    expect(await rpc<{ code: string }>(ana, name, body)).toMatchObject({ code: '42501' });
  }
  await bank('pay', {
    session: sessionOf((await payments(ana, { action: 'subscribe', plan: 'monthly' })).url),
    how: 'card',
  });
  const customer = value(`select stripe_id from app.customers where user_id = '${ana.id}'`);
  const gone = await fetch('http://127.0.0.1:54321/functions/v1/delete-account', {
    method: 'POST',
    headers: { authorization: `Bearer ${ana.token}` },
    body: JSON.stringify({ password: 'segredo-forte-81' }),
  });
  expect(gone.status).toBe(200);
  const { subscriptions } = await vault();
  expect(subscriptions.filter((item) => item.customer === customer)).toMatchObject([
    { status: 'canceled' },
  ]);
});

/* ---------- What the review of the money found ---------- */

const chargeOf = (who: Person) =>
  value(
    `select stripe_charge_id from public.event_orders where user_id = '${who.id}' and stripe_charge_id is not null order by created_at limit 1`,
  );
const buy = async (who: Person, event: string, lot: string) =>
  bank('pay', {
    session: sessionOf((await payments(who, { action: 'seat', event, lot })).url),
    how: 'card',
  });
const isOver = (event: string) =>
  sql(
    `update public.events set starts_at = now() - interval '5 days', ends_at = now() - interval '4 days' where id = '${event}'`,
  );
const sentTo = async (account: string) =>
  (await vault()).transfers.filter(({ destination }) => destination === account);

test('a payout comes back even when Stripe says no the first time, and after a refund by hand', async () => {
  const { organizer, account } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const [ana, bia] = await Promise.all([person('Ana'), person('Bia')]);
  await buy(ana, event, lot);
  await buy(bia, event, lot);
  isOver(event);
  await chores();
  expect(await sentTo(account)).toHaveLength(2);

  await bank('poor', { what: 'reversals', on: true });
  await bank('dispute', { charge: chargeOf(ana), status: 'needs_response' });
  expect((await sentTo(account)).filter(({ reversed }) => reversed)).toHaveLength(0);
  await bank('poor', { what: 'reversals', on: false });
  await chores();
  expect((await sentTo(account)).filter(({ reversed }) => reversed)).toHaveLength(1);

  await bank('giveBack', { charge: chargeOf(bia) });
  expect(orderOf(bia, event)).toBe('refunded');
  expect((await sentTo(account)).filter(({ reversed }) => reversed)).toHaveLength(2);
  await chores();
  expect(await sentTo(account)).toHaveLength(2);
});

test('an event taken away by the moderation gives the money back and pays nobody', async () => {
  const { organizer, account } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const past = await paidEvent(organizer, 5);
  const [ana, bia] = await Promise.all([person('Ana'), person('Bia')]);
  await buy(ana, event, lot);
  await buy(bia, past.event, past.lot);
  // Under review, who paid still sees it.
  sql(`update public.events set state = 'under_review' where id = '${event}'`);
  expect(await rpc(ana, 'get_event', { id: event })).toMatchObject({ id: event });
  sql(`update public.events set state = 'removed' where id = '${event}'`);
  isOver(past.event);
  sql(`update public.events set state = 'removed' where id = '${past.event}'`);
  await chores();
  expect([orderOf(ana, event), orderOf(bia, past.event)]).toEqual(['refunded', 'paid']);
  expect(await sentTo(account)).toHaveLength(0);
  sql(`update public.events set state = 'visible' where id = '${past.event}'`);
  await chores();
  expect(await sentTo(account)).toHaveLength(1);
});

test('paying late, after opening another page, is still worth', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const ana = await person('Ana');
  const first = sessionOf((await payments(ana, { action: 'seat', event, lot })).url);
  sql(
    `update public.event_orders set state = 'expired', holds_seat = false where user_id = '${ana.id}'; update public.event_lots set taken = 0 where id = '${lot}'`,
  );
  const second = sessionOf((await payments(ana, { action: 'seat', event, lot })).url);
  await bank('pay', { session: first, how: 'card' });
  expect([isGoing(ana, event), taken(lot)]).toEqual([true, '1']);
  const { sessions, charges } = await vault();
  expect(sessions.find(({ id }) => id === second)?.status).toBe('expired');
  expect(charges.at(-1)).toMatchObject({ refunded: false });

  // The time ends, the notice is lost, and the person comes back: Stripe is asked first.
  const bia = await person('Bia');
  const page = sessionOf((await payments(bia, { action: 'seat', event, lot })).url);
  sql(
    `update public.event_orders set reserved_until = now() - interval '1 minute' where user_id = '${bia.id}'`,
  );
  const again = sessionOf((await payments(bia, { action: 'seat', event, lot })).url);
  expect(again).not.toBe(page);
  expect((await vault()).sessions.find(({ id }) => id === page)?.status).toBe('expired');
  expect(taken(lot)).toBe('2');
});

test('a refund is only told when it is done, and one that fails is tried again', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const [ana, bia] = await Promise.all([person('Ana'), person('Bia')]);
  await buy(ana, event, lot);
  await buy(bia, event, lot);
  const told = (who: Person) =>
    value(
      `select count(*) from public.notifications where user_id = '${who.id}' and group_key like 'refund:%'`,
    );
  const intentOf = (who: Person) =>
    value(`select stripe_payment_intent_id from public.event_orders where user_id = '${who.id}'`);
  await bank('poor', { what: 'slow', on: true });
  await payments(ana, { action: 'refund', event });
  expect([orderOf(ana, event), told(ana)]).toEqual(['paid', '0']);
  expect(await rpc(ana, 'get_event', { id: event })).toMatchObject({
    order: { state: 'refunding' },
  });
  await bank('poor', { what: 'slow', on: false });
  await bank('refund', { intent: intentOf(ana), status: 'failed' });
  expect(told(ana)).toBe('0');
  await chores();
  expect([orderOf(ana, event), told(ana)]).toEqual(['refunded', '1']);

  // No balance now, and there is later: the same no is not heard for a day.
  await bank('poor', { what: 'refunds', on: true });
  await payments(bia, { action: 'refund', event });
  await chores();
  expect(orderOf(bia, event)).toBe('paid');
  await bank('poor', { what: 'refunds', on: false });
  await chores();
  expect(orderOf(bia, event)).toBe('refunded');
});

test('a cancelled event also gives back what the bank was holding, when it lets go', async () => {
  const { organizer } = await approvedSeller();
  const { event, lot } = await paidEvent(organizer, 5);
  const ana = await person('Ana');
  await buy(ana, event, lot);
  await bank('dispute', { charge: chargeOf(ana), status: 'needs_response' });
  await rpc(organizer, 'cancel_event', { event });
  await chores();
  expect(orderOf(ana, event)).toBe('disputed');
  await bank('dispute', { charge: chargeOf(ana), status: 'won' });
  expect(orderOf(ana, event)).toBe('refunded');
});

test('Pro paid with every notice lost, and an account that takes two tries to go', async () => {
  const ana = await person('Ana');
  const session = sessionOf((await payments(ana, { action: 'subscribe', plan: 'monthly' })).url);
  await bank('pay', { session, how: 'card' });
  // As if nothing had arrived.
  sql(
    `delete from public.entitlements where user_id = '${ana.id}'; insert into app.checkouts (session, user_id, created_at) values ('${session}', '${ana.id}', now() - interval '1 hour') on conflict (session) do update set created_at = excluded.created_at`,
  );
  await chores();
  expect(await rpc(ana, 'is_pro')).toBe(true);
  expect(value(`select count(*) from app.checkouts where user_id = '${ana.id}'`)).toBe('0');

  // The first try erased the customer at Stripe and stopped there.
  const customer = value(`select stripe_id from app.customers where user_id = '${ana.id}'`);
  await fetch(`http://127.0.0.1:12111/v1/customers/${customer}`, { method: 'DELETE' });
  const gone = await fetch('http://127.0.0.1:54321/functions/v1/delete-account', {
    method: 'POST',
    headers: { authorization: `Bearer ${ana.token}` },
    body: JSON.stringify({ password: 'segredo-forte-81' }),
  });
  expect(gone.status).toBe(200);
});

test('an event erased with its community keeps the money of who paid', async () => {
  const { organizer, account } = await approvedSeller();
  const next = await paidEvent(organizer, 5);
  const past = await paidEvent(organizer, 5);
  const [ana, bia] = await Promise.all([person('Ana'), person('Bia')]);
  await buy(ana, next.event, next.lot);
  await buy(bia, past.event, past.lot);
  isOver(past.event);
  sql(`delete from public.events where id in ('${next.event}', '${past.event}')`);
  await chores();
  const stateOf = (who: Person) =>
    value(`select state from public.event_orders where user_id = '${who.id}'`);
  expect([stateOf(ana), stateOf(bia)]).toEqual(['refunded', 'paid']);
  expect(await sentTo(account)).toHaveLength(1);
});
