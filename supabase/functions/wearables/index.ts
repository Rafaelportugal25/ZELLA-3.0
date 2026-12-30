// Whoop and Oura. The person says yes at the maker, and the keys stay here, encrypted: the app never
// sees them. Every two hours the days that changed are read again.
//
// The maker sends the browser back here with a code, and here it only goes on to the app: the code is
// spent by who is signed in and began the connection, so a link sent to someone else gives nothing.
import { call, isCron, personOf, Refusal } from '../_shared/admin.ts';
import { answer, corsFor, fieldsOf, siteOf } from '../_shared/http.ts';
import { fetchOf, isOn } from '../_shared/keys.ts';
import { type Day, type Maker, ouraDays, whoopDays } from '../_shared/makers.ts';
import { Sealed, vaultOf } from '../_shared/vault.ts';

const env = (name: string) => Deno.env.get(name) || undefined;
const CALLBACK = env('WEARABLES_CALLBACK') ?? `${env('SUPABASE_URL')}/functions/v1/wearables`;
const PHONE = 'zella://devices';
const DAY_MS = 86_400_000;
const FIRST_DAYS = 90;
/** A score may arrive, or change, a few days later. */
const AGAIN_DAYS = 4;
const MAX_PAGES = 30;
/** Of each run: how long it begins new readings, and how many together. */
const READ_MS = 60_000;
const AT_ONCE = 4;

const WHOOP = env('WHOOP_URL') ?? 'https://api.prod.whoop.com';
const OURA = env('OURA_URL') ?? 'https://api.ouraring.com';
const makers = {
  whoop: {
    id: env('WHOOP_CLIENT_ID'),
    secret: env('WHOOP_CLIENT_SECRET'),
    authorize: `${WHOOP}/oauth/oauth2/auth`,
    token: `${WHOOP}/oauth/oauth2/token`,
    // `offline` is what gives the key that renews.
    scope: 'offline read:recovery read:sleep read:cycles',
  },
  oura: {
    id: env('OURA_CLIENT_ID'),
    secret: env('OURA_CLIENT_SECRET'),
    authorize: `${env('OURA_URL') ?? 'https://cloud.ouraring.com'}/oauth/authorize`,
    token: `${OURA}/oauth/token`,
    scope: 'daily',
  },
} satisfies Record<Maker, unknown>;

/* ---------- Keys ---------- */

interface Keys {
  access: string;
  refresh: string | null;
  expires: string | null;
}
interface Taken extends Keys {
  person: string;
  device: Maker;
  lastSync: string | null;
  /** Says that it is still this run that has the connection. */
  claim: string;
}
class KeyRefused extends Error {}

const secret = env('HEALTH_TOKEN_KEY');
/** Only while the master key is being changed. See docs/operacao.md. */
const oldSecret = env('HEALTH_TOKEN_KEY_OLD');
const vault = secret ? vaultOf(secret, ...(oldSecret ? [oldSecret] : [])) : undefined;
const to64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

const placeOf = (person: string, device: Maker, field: 'access' | 'refresh') => ({
  person,
  table: 'device_tokens',
  field: `${device}.${field}`,
});
async function open(person: string, device: Maker, field: 'access' | 'refresh', sealed: string) {
  try {
    return await vault!.open(sealed, placeOf(person, device, field));
  } catch (error) {
    // Closed with a key that is no more: only connecting again helps.
    throw error instanceof Sealed ? new KeyRefused(device) : error;
  }
}

const isReady = (device: Maker) =>
  Boolean(secret && makers[device].id && isOn(device, makers[device].secret));

async function askKeys(device: Maker, body: Record<string, string>): Promise<Keys> {
  const { id, secret: password, token } = makers[device];
  const response = await fetchOf(device)(token, {
    method: 'POST',
    headers: { accept: 'application/json' },
    // The Worker, when it is the one that has it, puts the `client_secret`.
    body: new URLSearchParams({ ...body, client_id: id!, client_secret: password ?? '' }),
    signal: AbortSignal.timeout(15_000),
  });
  const keys = await response.json().catch(() => ({}));
  // Anything else, such as a wrong password of ours, is not a reason to disconnect anybody.
  if (keys.error === 'invalid_grant') throw new KeyRefused(device);
  if (!response.ok) throw new Error(`${device} token: ${response.status}`);
  if (typeof keys.access_token !== 'string') throw new Error(`${device} token: no key`);
  return {
    access: keys.access_token,
    refresh: keys.refresh_token ?? null,
    expires: keys.expires_in ? new Date(Date.now() + keys.expires_in * 1000).toISOString() : null,
  };
}
const renew = (device: Maker, refresh: string) =>
  askKeys(device, {
    grant_type: 'refresh_token',
    refresh_token: refresh,
    ...(device === 'whoop' ? { scope: 'offline' } : null),
  });
const keep = async (
  person: string,
  device: Maker,
  keys: Keys,
  version: string | null,
  claim: string | null = null,
) =>
  call('health_keep', {
    person,
    what: device,
    access_: await vault!.seal(keys.access, placeOf(person, device, 'access')),
    refresh_: keys.refresh && (await vault!.seal(keys.refresh, placeOf(person, device, 'refresh'))),
    expires: keys.expires,
    version,
    claim,
  });

/* ---------- Reading ---------- */

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

async function get(url: string, access: string) {
  const response = await fetch(url, {
    headers: { authorization: `Bearer ${access}`, accept: 'application/json' },
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 401) throw new KeyRefused();
  if (!response.ok) throw new Error(`read: ${response.status}`);
  return await response.json();
}

async function readWhoop(access: string, since: number) {
  // deno-lint-ignore no-explicit-any
  const all = async (path: string): Promise<any[]> => {
    const records = [];
    let next: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const query = new URLSearchParams({
        limit: '25',
        // The night of the first day began the day before.
        start: new Date(since - DAY_MS).toISOString(),
        ...(next ? { nextToken: next } : null),
      });
      const body = await get(`${WHOOP}/developer/v2/${path}?${query}`, access);
      records.push(...(body.records ?? []));
      next = body.next_token || undefined;
      if (!next) return records;
    }
    throw new Error('whoop: too many pages');
  };
  const [recoveries, sleeps, cycles] = await Promise.all([
    all('recovery'),
    all('activity/sleep'),
    all('cycle'),
  ]);
  return whoopDays({ recoveries, sleeps, cycles });
}

async function readOura(access: string, since: number) {
  // deno-lint-ignore no-explicit-any
  const all = async (path: string): Promise<any[]> => {
    const records = [];
    let next: string | undefined;
    for (let page = 0; page < MAX_PAGES; page++) {
      const query = new URLSearchParams({
        start_date: dayOf(since - DAY_MS),
        end_date: dayOf(Date.now() + DAY_MS),
        ...(next ? { next_token: next } : null),
      });
      const body = await get(`${OURA}/v2/usercollection/${path}?${query}`, access);
      records.push(...(body.data ?? []));
      next = body.next_token || undefined;
      if (!next) return records;
    }
    throw new Error('oura: too many pages');
  };
  const [sleeps, readiness, scores] = await Promise.all([
    all('sleep'),
    all('daily_readiness'),
    all('daily_sleep'),
  ]);
  return ouraDays({ sleeps, readiness, scores });
}

async function sync(taken: Taken) {
  const { person, device, claim } = taken;
  let access = '';
  let refresh: string | null = null;
  let isNew = false;
  const renewed = async () => {
    if (!refresh || isNew) throw new KeyRefused(device);
    const keys = await renew(device, refresh);
    // The old one is already worth nothing: it is kept before anything else.
    await keep(person, device, keys, null, claim);
    isNew = true;
    access = keys.access;
  };
  const oldest = Date.now() - FIRST_DAYS * DAY_MS;
  // After days without reading, it goes back to where it stopped.
  const since = taken.lastSync
    ? Math.max(oldest, Date.parse(taken.lastSync) - AGAIN_DAYS * DAY_MS)
    : oldest;
  const read = (): Promise<Day[]> => (device === 'whoop' ? readWhoop : readOura)(access, since);
  try {
    const first = await open(person, device, 'access', taken.access);
    const second = taken.refresh && (await open(person, device, 'refresh', taken.refresh));
    access = first.value;
    refresh = second && second.value;
    if (taken.expires && Date.parse(taken.expires) < Date.now() + 120_000) await renewed();
    // The master key changed: the next reading no longer needs the old one.
    else if (first.isOld || (second && second.isOld)) {
      await keep(person, device, { access, refresh, expires: taken.expires }, null, claim);
    }
    let found: Day[];
    try {
      found = await read();
    } catch (error) {
      if (!(error instanceof KeyRefused)) throw error;
      await renewed();
      found = await read();
    }
    const from = dayOf(since);
    const to = dayOf(Date.now() + DAY_MS);
    await call('health_arrived', {
      person,
      what: device,
      claim,
      since: from,
      days: found.filter(({ day }) => day >= from && day <= to),
    });
    return true;
  } catch (error) {
    if (error instanceof KeyRefused) await call('health_broken', { person, what: device, claim });
    // Never what was read, nor whose it was.
    else console.error(`sync ${device}: ${error instanceof Error ? error.message : 'failed'}`);
    return false;
  }
}

/** Gives a key back to its maker. True when there is nothing left to do. */
async function giveBack(person: string, device: Maker, sealed: Pick<Keys, 'access' | 'refresh'>) {
  const revoke = async (access: string) => {
    const response =
      device === 'whoop'
        ? await fetch(`${WHOOP}/developer/v2/user/access`, {
            method: 'DELETE',
            headers: { authorization: `Bearer ${access}` },
            signal: AbortSignal.timeout(15_000),
          })
        : await fetch(`${OURA}/oauth/revoke?${new URLSearchParams({ access_token: access })}`, {
            method: 'POST',
            signal: AbortSignal.timeout(15_000),
          });
    await response.body?.cancel();
    return response.status;
  };
  let status = await revoke((await open(person, device, 'access', sealed.access)).value);
  if (status === 401 && sealed.refresh) {
    const keys = await renew(device, (await open(person, device, 'refresh', sealed.refresh)).value);
    // The old one is spent: this is the only chance of the new one.
    for (let i = 0; i < 3; i++) {
      status = await revoke(keys.access).catch(() => 503);
      if (status < 500 && status !== 429) break;
      await new Promise((done) => setTimeout(done, 2000));
    }
  }
  if (status >= 500 || status === 429) throw new Error(`revoke ${device}: ${status}`);
}

async function chores() {
  if (!secret) return { read: 0 };
  let read = 0;
  const end = Date.now() + READ_MS;
  const work = async () => {
    while (Date.now() < end) {
      const [taken] = await call<Taken[]>('health_claim');
      if (!taken) return;
      if (isReady(taken.device) && (await sync(taken))) read += 1;
    }
  };
  // What fails here does not hold back the keys that have to be given back.
  await Promise.allSettled(Array.from({ length: AT_ONCE }, work));
  const old =
    await call<
      { id: number; person: string; device: Maker; access: string; refresh: string | null }[]
    >('health_revocations');
  const done: number[] = [];
  const again: number[] = [];
  for (const { id, person, device, ...sealed } of old) {
    try {
      await giveBack(person, device, sealed);
      done.push(id);
    } catch (error) {
      (error instanceof KeyRefused ? done : again).push(id);
    }
  }
  if (old.length > 0) await call('health_revocations', { done, again });
  return { read };
}

/* ---------- The person ---------- */

const makerOf = (value: unknown): Maker => {
  if (value !== 'whoop' && value !== 'oura') throw new Refusal('not_found');
  if (!isReady(value)) throw new Refusal('not_allowed');
  return value;
};

async function start(request: Request, person: string, body: Record<string, unknown>) {
  const device = makerOf(body.device);
  const state = to64(crypto.getRandomValues(new Uint8Array(24))).replace(/[+/=]/g, '-');
  await call('health_link', {
    person,
    what: device,
    state,
    back: body.isPhone === true ? PHONE : `${siteOf(request)}/devices`,
    version: typeof body.version === 'string' ? body.version : '',
  });
  const { authorize, id, scope } = makers[device];
  return {
    url: `${authorize}?${new URLSearchParams({
      response_type: 'code',
      client_id: id!,
      redirect_uri: CALLBACK,
      scope,
      state,
    })}`,
  };
}

async function finish(person: string, body: Record<string, unknown>) {
  if (typeof body.code !== 'string' || typeof body.state !== 'string') throw new Refusal('invalid');
  const link = await call<{ device: Maker; version: string } | null>('health_link_take', {
    person,
    state: body.state,
  });
  if (!link) throw new Refusal('link_expired');
  const { device, version } = link;
  let keys: Keys;
  try {
    keys = await askKeys(device, {
      grant_type: 'authorization_code',
      code: body.code,
      redirect_uri: CALLBACK,
    });
  } catch (error) {
    throw error instanceof KeyRefused ? new Refusal('link_expired') : error;
  }
  await keep(person, device, keys, version);
  const [taken] = await call<Taken[]>('health_claim', { only_for: person, only_device: device });
  // A first reading that fails is tried again in ten minutes.
  return { device, isRead: taken ? await sync(taken) : false };
}

/** From the maker to the app, with the code under a name that the sign-in does not look at. */
async function bounce(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = params.get('state') ?? '';
  const back = state && (await call<string | null>('health_link_back', { state }));
  if (!back)
    return new Response('Link expirado. Volte ao ZELLA e conecte de novo.', { status: 400 });
  const code = params.get('code');
  const query = new URLSearchParams(
    code ? { watch_code: code, watch_state: state } : { watch_error: '1' },
  );
  return new Response(null, {
    status: 302,
    headers: {
      location: `${back}?${query}`,
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
    },
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsFor(request) });
  try {
    if (request.method === 'GET') return await bounce(request);
    if (request.method !== 'POST') return answer(request, 405, { error: 'method' });
    if (request.headers.has('x-cron-key')) {
      if (!(await isCron(request))) return answer(request, 401, { error: 'signed_out' });
      return answer(request, 200, await chores());
    }
    const { user } = await personOf(request);
    const body = await fieldsOf(request);
    if (body.action === 'start') return answer(request, 200, await start(request, user.id, body));
    if (body.action === 'finish') return answer(request, 200, await finish(user.id, body));
    throw new Refusal('invalid');
  } catch (error) {
    if (error instanceof Refusal) return answer(request, error.status, { error: error.code });
    console.error(`wearables: ${error instanceof Error ? error.message : 'failed'}`);
    return answer(request, 500, { error: 'unknown' });
  }
});
