/** @jest-environment node */
declare global {
  /** The little that this file uses of Deno. */
  var Deno: { env: { get(name: string): string | undefined } };
}

type Keys = typeof import('../../supabase/functions/_shared/keys');

/** 32 at least. */
const PW = 'p'.repeat(32);
const ALL = {
  KEYS_URL: 'https://keys.test',
  KEYS_PASSWORD: PW,
  KEYS_SERVICES: 'anthropic, stripe',
};
const calls: { url: string; init?: RequestInit }[] = [];
const realFetch = global.fetch;

/** The module as it wakes up with these settings. */
function load(env: Record<string, string>): Keys {
  let keys!: Keys;
  global.Deno = { env: { get: (name) => env[name] } };
  jest.isolateModules(() => {
    keys = jest.requireActual('../../supabase/functions/_shared/keys');
  });
  return keys;
}
const headersOf = (n: number) => Object.fromEntries(new Headers(calls[n].init?.headers));

beforeEach(() => {
  calls.length = 0;
  global.fetch = jest.fn(async (url, init) => {
    calls.push({ url: String(url), init });
    return Response.json({ ok: true });
  });
});
afterAll(() => {
  global.fetch = realFetch;
  Reflect.deleteProperty(global, 'Deno');
});

describe('where the key of a service is', () => {
  it('without settings everything is as before', async () => {
    const { fetchOf, isKept, isOn } = load({});
    expect(isKept('anthropic')).toBe(false);
    expect([isOn('anthropic', 'k'), isOn('anthropic', ''), isOn('anthropic', undefined)]).toEqual([
      true,
      false,
      false,
    ]);
    await fetchOf('anthropic')('https://api.test/v1/messages', { headers: { 'x-api-key': 'k' } });
    expect(calls[0].url).toBe('https://api.test/v1/messages');
    expect(headersOf(0)).toEqual({ 'x-api-key': 'k' });
  });

  it('through the Worker goes the password, and never a key', async () => {
    const { fetchOf, isOn } = load(ALL);
    expect(isOn('stripe', undefined)).toBe(true);
    await fetchOf('stripe')('https://api.stripe.com/v1/prices?active=true', {
      method: 'GET',
      headers: { Authorization: 'Bearer old', 'X-Api-Key': 'old', 'stripe-version': 'v' },
    });
    expect(calls[0].url).toBe('https://keys.test/stripe/v1/prices?active=true');
    expect(calls[0].init?.method).toBe('GET');
    expect(headersOf(0)).toEqual({ 'stripe-version': 'v', 'x-zella-key': PW });
  });

  it('what came along with the copy of a value does not count', async () => {
    const { fetchOf } = load({
      ...ALL,
      KEYS_URL: ' https://keys.test/\n',
      KEYS_PASSWORD: `${PW}\n`,
    });
    await fetchOf('anthropic')('https://api.test/v1/messages');
    expect(calls[0].url).toBe('https://keys.test/anthropic/v1/messages');
    expect(headersOf(0)).toEqual({ 'x-zella-key': PW });
  });

  it('a service out of the list does not see the password', async () => {
    const { fetchOf, isOn } = load(ALL);
    expect(isOn('expo', undefined)).toBe(false);
    await fetchOf('expo')('https://exp.host/send');
    expect(calls[0].url).toBe('https://exp.host/send');
    expect(headersOf(0)).toEqual({});
  });

  it.each(['KEYS_URL', 'KEYS_PASSWORD'])('without %s the service is off', async (name) => {
    const { fetchOf, isOn } = load({ ...ALL, [name]: '' });
    expect(isOn('anthropic', 'old')).toBe(false);
    expect(() => fetchOf('anthropic')('https://api.test/')).toThrow('missing');
    expect(calls).toHaveLength(0);
  });

  it.each([
    ['KEYS_URL', 'http://keys.test'],
    ['KEYS_URL', 'swapped-with-the-password-0123456789'],
    ['KEYS_PASSWORD', 'p'.repeat(31)],
    ['KEYS_PASSWORD', `${PW}\n${PW}`],
    ['KEYS_PASSWORD', `${PW}é`],
  ])('a wrong %s turns the service off, and the error does not tell it', (name, value) => {
    const { fetchOf, isOn } = load({ ...ALL, [name]: value });
    expect(isOn('anthropic', 'old')).toBe(false);
    expect(() => fetchOf('anthropic')('https://api.test/')).toThrow(
      /^KEYS_URL or KEYS_PASSWORD is missing or wrong$/,
    );
    expect(calls).toHaveLength(0);
  });

  it('the password does not follow to another address', async () => {
    const { fetchOf, isTrue } = load(ALL);
    await fetchOf('anthropic')('https://api.test/v1/messages', { redirect: 'follow' });
    expect(calls[0].init?.redirect).toBe('manual');
    global.fetch = jest.fn(async () => new Response(null, { status: 307 }));
    await expect(isTrue('stripe', 'body')).rejects.toThrow('307');
  });

  it('on this computer it may go without https', async () => {
    const { fetchOf } = load({ ...ALL, KEYS_URL: 'http://host.docker.internal:12115' });
    await fetchOf('expo')('https://exp.host/');
    await fetchOf('stripe')('https://api.stripe.com/v1/prices');
    expect(calls[1].url).toBe('http://host.docker.internal:12115/stripe/v1/prices');
  });

  it('a notice is only true when the Worker says so', async () => {
    const { isTrue } = load(ALL);
    expect(await isTrue('stripe', 'body', { 'stripe-signature': 's' })).toBe(true);
    expect(calls[0].url).toBe('https://keys.test/check/stripe');
    expect(headersOf(0)).toMatchObject({ 'stripe-signature': 's', 'x-zella-key': PW });
    global.fetch = jest.fn(async () => Response.json({ ok: 'true' }));
    expect(await isTrue('stripe', 'body')).toBe(false);
    // Out is not "no": whoever sent it sends it again.
    global.fetch = jest.fn(async () => Response.json({ ok: true }, { status: 503 }));
    await expect(isTrue('stripe', 'body')).rejects.toThrow('503');
  });
});
