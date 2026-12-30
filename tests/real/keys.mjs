// The Worker of the keys, for the tests: the functions of the server ask it, and it calls the
// pretend services in place of the real ones.
import { SECRETS, startWorker } from '../keys/worker.mjs';

const PRETEND = {
  'api.stripe.com': 'http://127.0.0.1:12111',
  'api.revenuecat.com': 'http://127.0.0.1:12111',
  'api.anthropic.com': 'http://127.0.0.1:12112',
  'exp.host': 'http://127.0.0.1:12113',
  'api.prod.whoop.com': 'http://127.0.0.1:12114',
  'api.ouraring.com': 'http://127.0.0.1:12114',
};

await startWorker({
  host: '0.0.0.0',
  port: 12115,
  secrets: { ...SECRETS, WHOOP_CLIENT_SECRET: 'local', OURA_CLIENT_SECRET: 'local' },
  async outbound(request) {
    const { hostname, pathname, search } = new URL(request.url);
    const path = pathname.replace('/--/api/v2', '');
    const headers = Object.fromEntries(request.headers);
    // The `fetch` of Node writes these two by itself, and refuses to be given them.
    delete headers['content-length'];
    delete headers.host;
    return fetch(PRETEND[hostname] + path + search, {
      method: request.method,
      headers,
      body: request.method === 'GET' ? undefined : await request.arrayBuffer(),
    });
  },
});
