// The functions of the server ask, this puts the key and calls the service. Whoever asks proves who
// they are with a password that only the two sides have, and can only reach what is listed here.
import { isFromStripe, isSame } from './checks';
import { MissingSecret, read, type SecretName } from './secrets';

interface Service {
  origin: string;
  /** `METHOD /path`, whole. */
  allowed: RegExp;
  secret: SecretName;
  /** Where the service wants its key. */
  key: 'x-api-key' | 'bearer' | 'form';
}

const SERVICES: Record<string, Service> = {
  anthropic: {
    origin: 'https://api.anthropic.com',
    allowed: /^POST \/v1\/messages$/,
    secret: 'ANTHROPIC_API_KEY',
    key: 'x-api-key',
  },
  stripe: {
    origin: 'https://api.stripe.com',
    allowed:
      /^(GET|POST|DELETE) \/(v1\/(billing_portal\/sessions|charges|checkout\/sessions|customers|disputes|invoice_payments|payment_intents|prices|refunds|subscriptions|transfers)|v2\/core\/(accounts|account_links))(\/\w+)*$/,
    secret: 'STRIPE_SECRET_KEY',
    key: 'bearer',
  },
  revenuecat: {
    origin: 'https://api.revenuecat.com',
    allowed: /^GET \/v1\/subscribers\/[0-9a-f-]{36}$/,
    secret: 'REVENUECAT_SECRET_KEY',
    key: 'bearer',
  },
  expo: {
    origin: 'https://exp.host',
    allowed: /^POST \/--\/api\/v2\/push\/(send|getReceipts)$/,
    secret: 'EXPO_ACCESS_TOKEN',
    key: 'bearer',
  },
  whoop: {
    origin: 'https://api.prod.whoop.com',
    allowed: /^POST \/oauth\/oauth2\/token$/,
    secret: 'WHOOP_CLIENT_SECRET',
    key: 'form',
  },
  oura: {
    origin: 'https://api.ouraring.com',
    allowed: /^POST \/oauth\/token$/,
    secret: 'OURA_CLIENT_SECRET',
    key: 'form',
  },
};

/** Everything else, such as who asked and from where, stays here. */
const SENT = [
  'accept',
  'anthropic-beta',
  'anthropic-version',
  'content-type',
  'idempotency-key',
  'stripe-version',
];
const RETURNED = [
  'content-type',
  'request-id',
  'retry-after',
  'retry-after-ms',
  'stripe-should-retry',
  'x-should-retry',
];
const only = (names: string[], from: Headers) =>
  new Headers(names.flatMap((name) => (from.has(name) ? [[name, from.get(name)!]] : [])));
class NotListed extends Error {}
const say = (status: number, error: string, secret?: string) =>
  Response.json({ error, ...(secret && { secret }) }, { status });

async function forward(request: Request, env: Env, service: Service, path: string, search: string) {
  const key = await read(env, service.secret);
  // Real money only with the second switch, that stays with the functions (STRIPE_LIVE).
  if (key.includes('_live_') && request.headers.get('x-stripe-live') !== 'on') {
    return say(403, 'live_key_without_the_switch');
  }
  const headers = only(SENT, request.headers);
  let body: BodyInit | null = request.body;
  if (service.key === 'x-api-key') headers.set('x-api-key', key);
  if (service.key === 'bearer') headers.set('authorization', `Bearer ${key}`);
  if (service.key === 'form') {
    const form = new URLSearchParams(await request.text());
    form.set('client_secret', key);
    body = form;
  }
  const answer = await fetch(service.origin + path + search, {
    method: request.method,
    headers,
    body,
    // The key never follows to another address.
    redirect: 'manual',
    // Whoever asked gave up: the service stops too, and stops costing.
    signal: request.signal,
  });
  return new Response(answer.body, {
    status: answer.status,
    headers: only(RETURNED, answer.headers),
  });
}

async function answerTo(request: Request, env: Env, name: string, path: string, search: string) {
  if (request.method === 'POST' && name === 'check') {
    if (path === '/stripe') {
      const signature = request.headers.get('stripe-signature') ?? '';
      const secrets = await read(env, 'STRIPE_WEBHOOK_SECRET');
      return Response.json({ ok: await isFromStripe(await request.text(), signature, secrets) });
    }
    if (path === '/revenuecat') {
      const right = await read(env, 'REVENUECAT_WEBHOOK_AUTH');
      return Response.json({ ok: await isSame(await request.text(), right) });
    }
  }
  const service = Object.hasOwn(SERVICES, name) ? SERVICES[name] : undefined;
  if (!service?.allowed.test(`${request.method} ${path}`)) throw new NotListed();
  return forward(request, env, service, path, search);
}

export default {
  async fetch(request, env) {
    const start = Date.now();
    const { pathname, search } = new URL(request.url);
    const [, name = '', rest = ''] = /^\/([a-z]+)(\/.*)$/.exec(pathname) ?? [];
    let isKnown = false;
    let response: Response;
    let problem: string | undefined;
    try {
      isKnown = await isSame(
        request.headers.get('x-zella-key') ?? '',
        await read(env, 'KEYS_PASSWORD'),
      );
      response = isKnown
        ? await answerTo(request, env, name, rest, search)
        : say(401, 'not_allowed');
    } catch (error) {
      if (error instanceof MissingSecret) {
        problem = `missing ${error.secret}`;
        // Which one is missing is told only to who has the password.
        response = say(503, 'missing_secret', isKnown ? error.secret : undefined);
      } else if (error instanceof NotListed) {
        // Not to be taken for a 404 of the service.
        problem = 'not listed';
        response = say(404, 'not_listed');
      } else {
        problem = (error as Error).name;
        response = say(502, 'service_out');
      }
    }
    // What was asked is never written: only which service, how it went and how long it took.
    const service = isKnown && (name === 'check' || Object.hasOwn(SERVICES, name)) ? name : 'none';
    const line = { service, status: response.status, ms: Date.now() - start, problem };
    console[response.ok ? 'log' : 'error'](JSON.stringify(line));
    return response;
  },
} satisfies ExportedHandler<Env>;
