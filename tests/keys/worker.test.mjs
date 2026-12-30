// What the Worker of the keys lets through, what it refuses and what it never tells.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, before, beforeEach, describe, test } from 'node:test';

import { SECRETS, startWorker } from './worker.mjs';

const RIGHT = { 'x-zella-key': SECRETS.KEYS_PASSWORD };
const values = Object.values(SECRETS).flatMap((value) => value.split(','));
let worker;
let calls = [];
let reply;
let logs = '';

/** Keeps what would have gone out. */
async function outbound(request) {
  calls.push({
    url: request.url,
    method: request.method,
    headers: Object.fromEntries(request.headers),
    body: await request.text(),
  });
  return reply();
}
const ask = (path, init = {}) =>
  worker.dispatchFetch(`http://keys${path}`, {
    method: 'POST',
    body: '{}',
    redirect: 'manual',
    ...init,
    headers: { ...RIGHT, ...init.headers },
  });

before(async () => {
  worker = await startWorker({ outbound, onLog: (text) => (logs += text) });
});
after(() => worker.dispose());
beforeEach(() => {
  calls = [];
  reply = () => Response.json({ fine: true });
});

describe('who asks', () => {
  for (const [who, headers] of [
    ['nobody', { 'x-zella-key': '' }],
    ['a wrong password', { 'x-zella-key': SECRETS.KEYS_PASSWORD.slice(0, -1) }],
    ['the password with something more', { 'x-zella-key': `${SECRETS.KEYS_PASSWORD}1` }],
    [
      'the password in another place',
      { 'x-zella-key': '', authorization: `Bearer ${SECRETS.KEYS_PASSWORD}` },
    ],
  ]) {
    test(`${who} gets nothing, and nothing is called`, async () => {
      for (const path of ['/anthropic/v1/messages', '/check/revenuecat', '/none', '/']) {
        const response = await ask(path, { headers });
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), { error: 'not_allowed' });
      }
      assert.equal(calls.length, 0);
    });
  }
});

describe('the key of each service', () => {
  const person = '00000000-0000-4000-8000-000000000001';
  for (const [path, method, url, header, value] of [
    [
      '/anthropic/v1/messages',
      'POST',
      'https://api.anthropic.com/v1/messages',
      'x-api-key',
      'local-anthropic',
    ],
    [
      '/stripe/v1/prices?active=true',
      'GET',
      'https://api.stripe.com/v1/prices?active=true',
      'authorization',
      'Bearer rk_test_local',
    ],
    [
      '/stripe/v1/checkout/sessions/cs_1/expire',
      'POST',
      'https://api.stripe.com/v1/checkout/sessions/cs_1/expire',
      'authorization',
      'Bearer rk_test_local',
    ],
    [
      '/stripe/v2/core/account_links',
      'POST',
      'https://api.stripe.com/v2/core/account_links',
      'authorization',
      'Bearer rk_test_local',
    ],
    [
      `/revenuecat/v1/subscribers/${person}`,
      'GET',
      `https://api.revenuecat.com/v1/subscribers/${person}`,
      'authorization',
      'Bearer local-revenuecat',
    ],
    [
      '/expo/--/api/v2/push/send',
      'POST',
      'https://exp.host/--/api/v2/push/send',
      'authorization',
      'Bearer local-expo',
    ],
  ]) {
    test(`${method} ${path}`, async () => {
      const response = await ask(path, { method, body: method === 'GET' ? undefined : 'a=1' });
      assert.equal(response.status, 200);
      const [call] = calls;
      assert.equal(call.url, url);
      assert.equal(call.method, method);
      assert.equal(call.headers[header], value);
      assert.equal(call.body, method === 'GET' ? '' : 'a=1');
      assert.equal(call.headers['x-zella-key'], undefined);
    });
  }

  for (const [path, secret] of [
    ['/whoop/oauth/oauth2/token', 'local-whoop'],
    ['/oura/oauth/token', 'local-oura'],
  ]) {
    test(`${path}: inside what is sent, once`, async () => {
      await ask(path, { body: new URLSearchParams({ code: 'a&b', client_secret: 'mine' }) });
      const sent = new URLSearchParams(calls[0].body);
      assert.deepEqual(sent.getAll('client_secret'), [secret]);
      assert.equal(sent.get('code'), 'a&b');
      assert.match(calls[0].headers['content-type'], /x-www-form-urlencoded/);
    });
  }

  test('a key that came along, and who asked, do not go on', async () => {
    await ask('/anthropic/v1/messages', {
      headers: {
        'x-api-key': 'mine',
        authorization: 'Bearer mine',
        cookie: 'a=1',
        'x-forwarded-for': '10.0.0.1',
        'cf-connecting-ip': '10.0.0.1',
        'anthropic-version': '2023-06-01',
      },
    });
    const { headers } = calls[0];
    assert.equal(headers['x-api-key'], 'local-anthropic');
    assert.equal(headers['anthropic-version'], '2023-06-01');
    assert.doesNotMatch(JSON.stringify(headers), /mine|10\.0\.0\.1|cookie|local-password/);
  });
});

describe('what is not in the list', () => {
  for (const [method, path] of [
    ['GET', '/anthropic/v1/messages'],
    ['POST', '/anthropic/v1/messages/batches'],
    ['GET', '/anthropic/v1/models'],
    ['POST', '/anthropic/v1/messages/'],
    ['POST', '/anthropic//evil.example/v1/messages'],
    ['POST', '/anthropic/@evil.example/v1/messages'],
    ['POST', '/anthropic/v1/messages/../../v1/files'],
    ['POST', '/anthropic/v1/messages%2F..%2Ffiles'],
    ['POST', '/anthropic/v1/messages%0d%0ax'],
    ['GET', '/stripe/v1/balance'],
    ['POST', '/stripe/v1/payouts'],
    ['POST', '/stripe/v1/accounts'],
    ['GET', '/stripe/v1/customers/../balance'],
    ['GET', '/stripe/v1/customers_other'],
    ['PUT', '/stripe/v1/customers'],
    ['GET', '/revenuecat/v1/subscribers/someone'],
    ['DELETE', '/revenuecat/v1/subscribers/00000000-0000-4000-8000-000000000001'],
    ['POST', '/openai/v1/messages'],
    ['POST', '/constructor/v1/messages'],
    ['POST', '/https://evil.example/'],
    ['GET', '/check/stripe'],
    ['POST', '/check/other'],
    ['GET', '/'],
  ]) {
    test(`${method} ${path}`, async () => {
      const response = await ask(path, { method, body: method === 'GET' ? undefined : '{}' });
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { error: 'not_listed' });
      assert.equal(calls.length, 0);
    });
  }
});

describe('what comes back', () => {
  test('the answer as it is, without what is only for us', async () => {
    reply = () =>
      new Response('{"type":"error"}', {
        status: 529,
        headers: {
          'content-type': 'application/json',
          'retry-after': '7',
          'set-cookie': 'a=1',
          'anthropic-organization-id': 'org',
        },
      });
    const response = await ask('/anthropic/v1/messages');
    assert.equal(response.status, 529);
    assert.equal(await response.text(), '{"type":"error"}');
    assert.equal(response.headers.get('retry-after'), '7');
    assert.equal(response.headers.get('set-cookie'), null);
    assert.equal(response.headers.get('anthropic-organization-id'), null);
  });

  test('a move to another address is not followed with the key', async () => {
    reply = () =>
      new Response(null, { status: 307, headers: { location: 'https://evil.example/' } });
    const response = await ask('/anthropic/v1/messages');
    assert.equal(response.status, 307);
    assert.equal(response.headers.get('location'), null);
    assert.equal(calls.length, 1);
  });

  test('a service that is out', async () => {
    reply = () => {
      throw new Error('out');
    };
    const response = await ask('/anthropic/v1/messages');
    assert.ok(response.status >= 500);
  });
});

describe('who sent a notice', () => {
  const body = '{"id":"evt_1","name":"José"}';
  const now = () => Math.floor(Date.now() / 1000);
  const sign = (secret, time = now(), text = body) =>
    createHmac('sha256', secret).update(`${time}.${text}`).digest('hex');
  const check = async (header, text = body) =>
    (
      await (
        await ask('/check/stripe', { body: text, headers: { 'stripe-signature': header } })
      ).json()
    ).ok;

  test('Stripe, for each of the two addresses', async () => {
    for (const secret of ['whsec_local', 'whsec_other']) {
      assert.equal(await check(`t=${now()},v1=${sign(secret)}`), true);
    }
    // While a secret is being changed Stripe sends two.
    assert.equal(await check(`t=${now()},v1=${'0'.repeat(64)},v1=${sign('whsec_local')}`), true);
  });

  test('not somebody else, not changed, not old', async () => {
    const old = now() - 301;
    for (const header of [
      '',
      't=,v1=',
      `v1=${sign('whsec_local')}`,
      `t=${now()}`,
      `t=${now()},v1=${sign('whsec_mine')}`,
      `t=${now()},v1=${sign('')}`,
      `t=${now()},v0=${sign('whsec_local')}`,
      `t=${old},v1=${sign('whsec_local', old)}`,
      `t=${now() + 301},v1=${sign('whsec_local', now() + 301)}`,
      `t=${now()},v1=${sign('whsec_local', now() - 9)}`,
    ]) {
      assert.equal(await check(header), false, header);
    }
    assert.equal(await check(`t=${now()},v1=${sign('whsec_local')}`, `${body} `), false);
  });

  test('RevenueCat, by its password', async () => {
    for (const [given, ok] of [
      ['local', true],
      ['loca', false],
      ['local ', false],
      ['', false],
    ]) {
      const response = await ask('/check/revenuecat', { body: given });
      assert.deepEqual(await response.json(), { ok });
    }
  });
});

test('nothing that was asked, and no key, is in the records', async () => {
  logs = '';
  await ask('/anthropic/v1/messages?q=segredo-na-busca', { body: '{"a":"dor-no-joelho"}' });
  await ask('/pessoa/dor-no-joelho');
  await ask('/pessoa/dor-no-joelho', { headers: { 'x-zella-key': 'errada' } });
  for (let i = 0; i < 50 && (logs.match(/"service"/g) ?? []).length < 3; i++) {
    await new Promise((done) => setTimeout(done, 100));
  }
  assert.match(logs, /"service":"anthropic","status":200/);
  assert.match(logs, /"service":"none","status":404,"ms":\d+,"problem":"not listed"/);
  assert.match(logs, /"service":"none","status":401/);
  assert.doesNotMatch(logs, /segredo|joelho|pessoa|errada/);
  for (const value of values.filter((v) => v !== 'local')) assert.ok(!logs.includes(value), value);
});

describe('a secret that is missing', () => {
  const start = (options) => startWorker({ outbound, ...options });
  const post = (at, path, headers = RIGHT) =>
    at.dispatchFetch(`http://keys${path}`, { method: 'POST', body: '{}', headers });

  test('is named, to who has the password', async () => {
    const { ANTHROPIC_API_KEY, ...secrets } = SECRETS;
    assert.ok(ANTHROPIC_API_KEY);
    // One is in wrangler.jsonc and not in the store; the other is in neither.
    const at = await start({ secrets, bound: ['KEYS_PASSWORD', 'ANTHROPIC_API_KEY'] });
    for (const [path, secret] of [
      ['/anthropic/v1/messages', 'ANTHROPIC_API_KEY'],
      ['/stripe/v1/customers', 'STRIPE_SECRET_KEY'],
    ]) {
      const response = await post(at, path);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'missing_secret', secret });
    }
    await at.dispose();
  });

  test('without the password of the two sides nobody enters', async () => {
    const at = await start({ secrets: {}, bound: [] });
    for (const headers of [{}, { 'x-zella-key': '' }, { 'x-zella-key': 'undefined' }]) {
      const response = await post(at, '/anthropic/v1/messages', headers);
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { error: 'missing_secret' });
    }
    assert.equal(calls.length, 0);
    await at.dispose();
  });
});

test('a short password opens nothing, not even for who has it', async () => {
  const short = 'p'.repeat(31);
  const at = await startWorker({ outbound, secrets: { ...SECRETS, KEYS_PASSWORD: short } });
  const init = { method: 'POST', body: '{}', headers: { 'x-zella-key': short } };
  const response = await at.dispatchFetch('http://keys/anthropic/v1/messages', init);
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'missing_secret' });
  assert.equal(calls.length, 0);
  await at.dispose();
});

test('spaces in the list of Stripe are not a secret, nor part of one', async () => {
  const at = await startWorker({
    outbound,
    secrets: { ...SECRETS, STRIPE_WEBHOOK_SECRET: 'whsec_a, ,whsec_b ' },
  });
  const time = Math.floor(Date.now() / 1000);
  const answer = async (secret) => {
    const mac = createHmac('sha256', secret).update(`${time}.{}`).digest('hex');
    const headers = { ...RIGHT, 'stripe-signature': `t=${time},v1=${mac}` };
    const init = { method: 'POST', body: '{}', headers };
    return (await (await at.dispatchFetch('http://keys/check/stripe', init)).json()).ok;
  };
  assert.equal(await answer('whsec_a'), true);
  assert.equal(await answer('whsec_b'), true);
  assert.equal(await answer(' '), false);
  await at.dispose();
});

test('a line that came along with the copy of a value does not count', async () => {
  const at = await startWorker({
    outbound,
    secrets: {
      KEYS_PASSWORD: `${SECRETS.KEYS_PASSWORD}\n`,
      ANTHROPIC_API_KEY: ' local-anthropic\n',
    },
  });
  const init = { method: 'POST', body: '{}', headers: RIGHT };
  assert.equal((await at.dispatchFetch('http://keys/anthropic/v1/messages', init)).status, 200);
  assert.equal(calls[0].headers['x-api-key'], 'local-anthropic');
  await at.dispose();
});

test('a key of real money needs the second switch', async () => {
  const at = await startWorker({
    outbound,
    secrets: { ...SECRETS, STRIPE_SECRET_KEY: 'rk_live_local' },
  });
  const post = (headers) =>
    at.dispatchFetch('http://keys/stripe/v1/refunds', { method: 'POST', body: 'a=1', headers });
  assert.equal((await post(RIGHT)).status, 403);
  assert.equal(calls.length, 0);
  assert.equal((await post({ ...RIGHT, 'x-stripe-live': 'on' })).status, 200);
  assert.equal(calls[0].headers['x-stripe-live'], undefined);
  await at.dispose();
});
