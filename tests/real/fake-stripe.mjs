// A pretend Stripe, for the tests: it keeps what the server creates, shows a payment page and sends
// signed notices. It copies only the shapes that the server reads. Real sandbox checks are manual
// (docs/pagamentos.md).
import { createHmac, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const WEBHOOK = 'http://127.0.0.1:54321/functions/v1/stripe-webhook';
const SECRET = 'whsec_local';
const db = Object.fromEntries(
  ['customers', 'sessions', 'intents', 'charges', 'refunds', 'transfers', 'disputes'].map((k) => [
    k,
    new Map(),
  ]),
);
Object.assign(db, {
  subscriptions: new Map(),
  invoices: new Map(),
  accounts: new Map(),
  people: new Map(),
});
const once = new Map();
const calls = [];
/** Stripe refuses these until told otherwise. */
const broken = new Set();
/** What there is no money for: `refunds`, `reversals`. `slow`: refunds wait for the bank. */
const poor = new Set();
let serial = 0;
const id = (kind) => `${kind}_${(serial++).toString(36)}${randomUUID().slice(0, 8)}`;
const now = () => Math.floor(Date.now() / 1000);
const DAY = 86400;
const PRICES = {
  zella_pro_monthly: { id: 'price_m', unit_amount: 2990, recurring: { interval: 'month' } },
  zella_pro_yearly: { id: 'price_y', unit_amount: 29900, recurring: { interval: 'year' } },
};

/** `a[b][0]=c` as an object. */
function parse(text) {
  const out = {};
  for (const [key, value] of new URLSearchParams(text)) {
    const path = key.split(/[[\]]+/).filter(Boolean);
    let at = out;
    path.slice(0, -1).forEach((part) => (at = at[part] ??= {}));
    at[path.at(-1)] = value;
  }
  return out;
}

export function sign(body, secret = SECRET, at = now()) {
  return `t=${at},v1=${createHmac('sha256', secret).update(`${at}.${body}`).digest('hex')}`;
}
async function tell(type, object, eventId = id('evt')) {
  const body = JSON.stringify({
    id: eventId,
    object: 'event',
    type,
    livemode: false,
    created: now(),
    data: { object },
  });
  const response = await fetch(WEBHOOK, {
    method: 'POST',
    headers: { 'stripe-signature': sign(body), 'content-type': 'application/json' },
    body,
  });
  return { status: response.status, body: await response.json() };
}

function newCharge(amount, extra) {
  const intent = { id: id('pi'), object: 'payment_intent', status: 'succeeded', amount, ...extra };
  const charge = {
    id: id('ch'),
    object: 'charge',
    amount,
    refunded: false,
    disputed: false,
    payment_intent: intent.id,
  };
  intent.latest_charge = charge.id;
  db.intents.set(intent.id, intent);
  db.charges.set(charge.id, charge);
  return { intent, charge };
}
function newInvoice(subscription, amount) {
  const { intent } = amount > 0 ? newCharge(amount) : { intent: null };
  const invoice = {
    id: id('in'),
    object: 'invoice',
    amount_paid: amount,
    payment_intent: intent?.id ?? null,
    parent: { subscription_details: { subscription: subscription.id } },
  };
  db.invoices.set(invoice.id, invoice);
  subscription.latest_invoice = invoice.id;
  return invoice;
}

/** What the person does in the payment page. */
async function pay(session, how) {
  if (session.status !== 'open') return [];
  if (how === 'fail') return []; // A refused card leaves the page open.
  session.status = 'complete';
  if (session.mode === 'payment') {
    const { intent, charge } = newCharge(session.amount_total, {
      metadata: session.payment_intent_data?.metadata,
    });
    session.payment_intent = intent.id;
    if (how === 'pix') {
      intent.status = 'processing';
      intent.latest_charge = null;
      session.pending = charge.id;
      return [await tell('checkout.session.completed', session)];
    }
    session.payment_status = 'paid';
    return [await tell('checkout.session.completed', session)];
  }
  const trial = Number(session.subscription_data?.trial_period_days ?? 0);
  const price = Object.values(PRICES).find((p) => p.id === session.line_items[0].price);
  const length = trial ? trial * DAY : price.recurring.interval === 'year' ? 365 * DAY : 30 * DAY;
  const subscription = {
    id: id('sub'),
    object: 'subscription',
    status: trial ? 'trialing' : 'active',
    customer: session.customer,
    created: now(),
    cancel_at_period_end: false,
    cancel_at: null,
    items: { data: [{ price, current_period_start: now(), current_period_end: now() + length }] },
  };
  db.subscriptions.set(subscription.id, subscription);
  newInvoice(subscription, trial ? 0 : price.unit_amount);
  session.subscription = subscription.id;
  session.payment_status = trial ? 'no_payment_required' : 'paid';
  return [
    await tell('customer.subscription.created', subscription),
    await tell('checkout.session.completed', session),
  ];
}
/** The bank answers about a Pix. */
async function settlePix(session, ok) {
  const intent = db.intents.get(session.payment_intent);
  if (ok) {
    Object.assign(intent, { status: 'succeeded', latest_charge: session.pending });
    session.payment_status = 'paid';
    return tell('checkout.session.async_payment_succeeded', session);
  }
  intent.status = 'requires_payment_method';
  return tell('checkout.session.async_payment_failed', session);
}

const list = (data) => ({ object: 'list', data, has_more: false });
const page = (s) => `<!doctype html><meta charset="utf-8"><title>Pagamento de teste</title>
<h1>${s.mode === 'payment' ? s.line_items[0].price_data.product_data.name : 'ZELLA Pro'}</h1>
${['card', 'pix', 'fail'].map((how) => `<form method="post" action="/pay/${s.id}/${how}"><button>${how}</button></form>`).join('')}
<a href="${s.cancel_url}">voltar</a>`;

/** Stripe answers the same to the same key, and refuses it with other values. */
function idempotent(key, text, make) {
  if (!key) return make();
  const known = once.get(key);
  if (known) {
    if (known.text !== text) throw { code: 'idempotency_error', status: 400 };
    if (known.error) throw known.error;
    return known.answer;
  }
  // A clear no is remembered too, as Stripe does.
  let answer;
  try {
    answer = make();
  } catch (error) {
    once.set(key, { text, error });
    throw error;
  }
  once.set(key, { text, answer });
  return answer;
}
const expand = (session) => {
  const intent = db.intents.get(session.payment_intent);
  return {
    ...session,
    payment_intent: intent
      ? { ...intent, latest_charge: db.charges.get(intent.latest_charge) ?? null }
      : null,
  };
};
const get = (map, key) => {
  const item = map.get(key);
  if (!item) throw { code: 'resource_missing', status: 404 };
  return item;
};

function api(method, path, query, body, text, key) {
  const [version, kind, item, action, extra] = path.split('/').slice(1);
  const made = (map, prefix, value) =>
    idempotent(key, text, () => {
      const object = { id: id(prefix), ...value };
      map.set(object.id, object);
      return object;
    });
  if (version === 'v2') {
    if (item === 'account_links')
      return {
        url: `http://localhost:12111/onboard/${body.account}?back=${encodeURIComponent(body.use_case.account_onboarding.return_url)}`,
      };
    if (method === 'POST')
      return made(db.accounts, 'acct', {
        metadata: body.metadata,
        configuration: {
          recipient: {
            capabilities: { stripe_balance: { stripe_transfers: { status: 'restricted' } } },
          },
        },
      });
    return get(db.accounts, action);
  }
  if (kind === 'subscribers') return { subscriber: { subscriptions: db.people.get(item) ?? {} } };
  if (kind === 'customers') {
    if (method === 'DELETE') {
      get(db.customers, item);
      for (const s of db.subscriptions.values()) if (s.customer === item) s.status = 'canceled';
      db.customers.delete(item);
      return { id: item, deleted: true };
    }
    return made(db.customers, 'cus', body);
  }
  if (kind === 'prices')
    return list(
      Object.entries(PRICES)
        .filter(([k]) => Object.values(query.lookup_keys ?? {}).includes(k))
        .map(([, p]) => p),
    );
  if (kind === 'billing_portal')
    return {
      url: `http://localhost:12111/portal/${body.customer}?back=${encodeURIComponent(body.return_url)}`,
    };
  if (kind === 'checkout') {
    if (method === 'GET' && !action)
      return list(
        [...db.sessions.values()].filter(
          (s) => s.customer === query.customer && s.status === query.status,
        ),
      );
    if (method === 'GET') return expand(get(db.sessions, action));
    if (extra === 'expire') {
      const session = get(db.sessions, action);
      if (session.status !== 'open') throw { code: 'invalid', status: 400 };
      session.status = 'expired';
      void tell('checkout.session.expired', session);
      return session;
    }
    if (body.expires_at && Number(body.expires_at) < now() + 1800)
      throw { code: 'expires_at', status: 400 };
    return idempotent(key, text, () => {
      const session = {
        ...body,
        id: id('cs_test'),
        object: 'checkout.session',
        status: 'open',
        payment_status: 'unpaid',
        payment_intent: null,
        subscription: null,
        customer: body.customer ?? null,
        amount_total: Number(body.line_items[0].price_data?.unit_amount ?? 0),
      };
      session.url = `http://localhost:12111/page/${session.id}`;
      db.sessions.set(session.id, session);
      return session;
    });
  }
  if (kind === 'payment_intents') {
    const intent = get(db.intents, item);
    return { ...intent, latest_charge: db.charges.get(intent.latest_charge) ?? null };
  }
  if (kind === 'charges') return get(db.charges, item);
  if (kind === 'disputes')
    return list([...db.disputes.values()].filter((d) => d.charge === query.charge));
  if (kind === 'refunds' && method === 'GET')
    return item
      ? get(db.refunds, item)
      : list([...db.refunds.values()].filter((r) => r.payment_intent === query.payment_intent));
  if (kind === 'refunds')
    return idempotent(key, text, () => {
      if (poor.has('refunds')) throw { code: 'balance_insufficient', status: 400 };
      const charge = db.charges.get(db.intents.get(body.payment_intent).latest_charge);
      if (charge.refunded) throw { code: 'charge_already_refunded', status: 400 };
      charge.refunded = true;
      const refund = {
        id: id('re'),
        status: poor.has('slow') ? 'pending' : 'succeeded',
        payment_intent: body.payment_intent,
      };
      db.refunds.set(refund.id, refund);
      void tell('charge.refunded', charge);
      return refund;
    });
  if (kind === 'transfers') {
    if (action === 'reversals') {
      if (poor.has('reversals')) throw { code: 'balance_insufficient', status: 400 };
      const transfer = get(db.transfers, item);
      if (transfer.reversed) throw { code: 'transfer_already_reversed', status: 400 };
      transfer.reversed = true;
      return { id: id('trr') };
    }
    if (method === 'GET')
      return list(
        [...db.transfers.values()].filter((t) => t.transfer_group === query.transfer_group),
      );
    return made(db.transfers, 'tr', { ...body, reversed: false });
  }
  if (kind === 'invoice_payments')
    return list(
      [...db.invoices.values()]
        .filter(
          (i) =>
            i.payment_intent &&
            (query.invoice
              ? i.id === query.invoice
              : i.payment_intent === query.payment?.payment_intent),
        )
        .map((i) => ({
          invoice: query.invoice ? i.id : i,
          payment: { type: 'payment_intent', payment_intent: i.payment_intent },
        })),
    );
  if (kind === 'subscriptions') {
    if (!item)
      return list([...db.subscriptions.values()].filter((s) => s.customer === query.customer));
    const subscription = get(db.subscriptions, item);
    if (method === 'DELETE') {
      subscription.status = 'canceled';
      void tell('customer.subscription.deleted', subscription);
    }
    return subscription;
  }
  throw { code: `unknown ${method} ${path}`, status: 404 };
}

/** What a test does from outside: `POST /test/<action>` with JSON. */
const control = {
  tell: ({ type, object, eventId }) => tell(type, object, eventId),
  state: () => Object.fromEntries(Object.entries(db).map(([k, map]) => [k, [...map.values()]])),
  calls: () => calls.splice(0),
  approve: ({ account }) => {
    get(
      db.accounts,
      account,
    ).configuration.recipient.capabilities.stripe_balance.stripe_transfers.status = 'active';
    return {};
  },
  pay: ({ session, how }) => pay(get(db.sessions, session), how),
  pix: ({ session, ok }) => settlePix(get(db.sessions, session), ok),
  expire: ({ session }) => {
    const found = get(db.sessions, session);
    found.status = 'expired';
    return tell('checkout.session.expired', found);
  },
  dispute: ({ charge, status }) => {
    get(db.charges, charge).disputed = true;
    db.disputes.set(charge, { id: `dp_${charge}`, charge, status });
    return tell(status === 'needs_response' ? 'charge.dispute.created' : 'charge.dispute.closed', {
      id: `dp_${charge}`,
      charge,
    });
  },
  subscription: ({ id: which, ...change }) => {
    const found = get(db.subscriptions, which);
    const { period, ...rest } = change;
    Object.assign(found, rest);
    Object.assign(found.items.data[0], period);
    return tell('customer.subscription.updated', found);
  },
  store: ({ person, subscriptions }) => {
    db.people.set(person, subscriptions);
    return {};
  },
  poor: ({ what, on }) => {
    poor[on ? 'add' : 'delete'](what);
    return {};
  },
  /** The bank answers about a refund that was waiting. */
  refund: ({ intent, status }) => {
    const refund = [...db.refunds.values()].filter((r) => r.payment_intent === intent).at(-1);
    refund.status = status;
    if (status === 'failed') db.charges.get(db.intents.get(intent).latest_charge).refunded = false;
    return tell(status === 'failed' ? 'refund.failed' : 'refund.updated', refund);
  },
  /** Somebody gives it back by the site of Stripe. */
  giveBack: ({ charge }) => {
    const found = get(db.charges, charge);
    found.refunded = true;
    const refund = { id: id('re'), status: 'succeeded', payment_intent: found.payment_intent };
    db.refunds.set(refund.id, refund);
    return tell('charge.refunded', found);
  },
  break: ({ path, on }) => {
    broken[on ? 'add' : 'delete'](path);
    return {};
  },
};

export function start(port = 12111) {
  const server = createServer(async (request, response) => {
    const url = new URL(request.url, 'http://x');
    let text = '';
    for await (const part of request) text += part;
    const send = (status, body, type = 'application/json') => {
      response.writeHead(status, { 'content-type': type });
      response.end(typeof body === 'string' ? body : JSON.stringify(body));
    };
    const go = (to) => {
      response.writeHead(303, { location: to });
      response.end();
    };
    try {
      const [, area, item, how] = url.pathname.split('/');
      if (area === 'page') return send(200, page(get(db.sessions, item)), 'text/html');
      if (area === 'pay') {
        const session = get(db.sessions, item);
        await pay(session, how);
        return go(how === 'fail' ? `/page/${item}` : session.success_url);
      }
      if (area === 'onboard') {
        control.approve({ account: item });
        return go(url.searchParams.get('back'));
      }
      if (area === 'portal') {
        for (const s of db.subscriptions.values()) {
          if (s.customer === item && s.status !== 'canceled')
            await control.subscription({ id: s.id, cancel_at_period_end: true });
        }
        return go(url.searchParams.get('back'));
      }
      if (area === 'test') return send(200, (await control[item](JSON.parse(text || '{}'))) ?? {});
      calls.push(`${request.method} ${url.pathname}`);
      if (broken.has(url.pathname)) throw { code: 'broken', status: 503 };
      const body = request.headers['content-type']?.includes('json')
        ? JSON.parse(text || '{}')
        : parse(text);
      return send(
        200,
        api(
          request.method,
          url.pathname,
          parse(url.search.slice(1)),
          body,
          text,
          request.headers['idempotency-key'],
        ),
      );
    } catch (error) {
      if (!error.code) console.error(error);
      return send(error.status ?? 500, {
        error: {
          type: 'invalid_request_error',
          code: error.code,
          message: String(error.code ?? error),
        },
      });
    }
  });
  return new Promise((done) => server.listen(port, '0.0.0.0', () => done(server)));
}

if (process.argv[1] === new URL(import.meta.url).pathname) await start();
