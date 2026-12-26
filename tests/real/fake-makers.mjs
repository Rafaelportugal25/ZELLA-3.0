// Pretend Whoop and Oura, for the tests. The page of permission says yes at once, or no after
// /test/refuse. The first key of Whoop is already old, so the server has to renew it.
import { createServer } from 'node:http';

const DAY = 86_400_000;
let state = {};
const reset = () =>
  (state = { refuse: false, renewed: 0, revoked: [], isDown: false, isDead: false });
reset();
const spent = new Set();
const dayOf = (ago) => new Date(Date.now() - 3 * 3_600_000 - ago * DAY).toISOString().slice(0, 10);

const whoop = {
  recovery: (n) => ({
    cycle_id: n,
    sleep_id: `s${n}`,
    score_state: 'SCORED',
    score: { recovery_score: 40 + n, resting_heart_rate: 48, hrv_rmssd_milli: 82.4 },
  }),
  'activity/sleep': (n) => ({
    id: `s${n}`,
    end: `${dayOf(n)}T10:00:00.000Z`,
    timezone_offset: '-03:00',
    nap: false,
    score_state: 'SCORED',
    score: {
      sleep_performance_percentage: 91,
      stage_summary: {
        total_light_sleep_time_milli: 4 * 3_600_000,
        total_slow_wave_sleep_time_milli: 2 * 3_600_000,
        total_rem_sleep_time_milli: 1.5 * 3_600_000,
      },
    },
  }),
  cycle: (n) => ({ id: n, score_state: 'SCORED', score: { strain: 12.44 } }),
};
const oura = {
  sleep: (n) => ({
    day: dayOf(n),
    type: 'long_sleep',
    average_hrv: 55,
    lowest_heart_rate: 51,
    total_sleep_duration: 27_000,
  }),
  daily_readiness: (n) => ({ day: dayOf(n), score: 77 }),
  daily_sleep: (n) => ({ day: dayOf(n), score: 84 }),
};

createServer(async (request, response) => {
  let text = '';
  for await (const part of request) text += part;
  const url = new URL(request.url, 'http://localhost');
  const query = url.searchParams;
  const json = (status, value) => {
    response.writeHead(status, { 'content-type': 'application/json' });
    response.end(JSON.stringify(value));
  };
  if (url.pathname === '/test/state') return json(200, state);
  if (url.pathname === '/test/set') {
    reset();
    Object.assign(state, JSON.parse(text || '{}'));
    return json(200, state);
  }
  if (state.isDown) return json(503, {});
  if (/\/oauth2?\/(oauth2\/auth|authorize)$/.test(url.pathname)) {
    const back = new URL(query.get('redirect_uri'));
    back.searchParams.set('state', query.get('state'));
    if (state.refuse) back.searchParams.set('error', 'access_denied');
    else back.searchParams.set('code', `code-${Math.random()}`);
    response.writeHead(302, { location: back.href });
    return response.end();
  }
  if (url.pathname.endsWith('/token')) {
    const body = new URLSearchParams(text);
    const key = body.get('code') ?? body.get('refresh_token');
    // Codes and keys that renew work once.
    if (!key || spent.has(key) || body.get('client_secret') !== 'local' || state.isDead) {
      return json(400, { error: 'invalid_grant' });
    }
    spent.add(key);
    if (body.get('grant_type') === 'refresh_token') state.renewed += 1;
    return json(200, {
      access_token: `${body.get('grant_type') === 'refresh_token' ? 'new' : 'old'}-${Math.random()}`,
      refresh_token: `refresh-${Math.random()}`,
      expires_in: 3600,
    });
  }
  const token = (request.headers.authorization ?? '').replace('Bearer ', '');
  if (url.pathname === '/developer/v2/user/access') {
    state.revoked.push('whoop');
    response.writeHead(204);
    return response.end();
  }
  if (url.pathname === '/oauth/revoke') {
    state.revoked.push('oura');
    return json(200, {});
  }
  const one = whoop[url.pathname.replace('/developer/v2/', '')];
  if (one) {
    if (!token.startsWith('new')) return json(401, {});
    // Two pages: today and yesterday, then the day before.
    return query.get('nextToken')
      ? json(200, { records: [one(2)] })
      : json(200, { records: [one(0), one(1)], next_token: 'more' });
  }
  const other = oura[url.pathname.replace('/v2/usercollection/', '')];
  if (other && token) return json(200, { data: [other(1), other(0)], next_token: null });
  return json(404, {});
}).listen(12114, '0.0.0.0');
