// The keys of outside services stay in the Secrets Store of Cloudflare, that only a Worker reads
// (workers/keys). A service named in KEYS_SERVICES is reached through it, and its key is not here.
// Any other is called straight, with the key in the secrets of the functions, as before.

// Typed by hand in a panel: a space or a line at the end is not part of it.
const env = (name: string) => Deno.env.get(name)?.trim() || undefined;

/** Only with https, so nobody on the way reads the password. This computer is the exception. */
function addressOf(value = ''): string | undefined {
  if (!URL.canParse(value)) return undefined;
  const { protocol, hostname, origin } = new URL(value);
  const isHere = ['host.docker.internal', 'localhost', '127.0.0.1'].includes(hostname);
  return protocol === 'https:' || (protocol === 'http:' && isHere) ? origin : undefined;
}

// A wrong value counts as missing. Used as it is, the error would print it in the logs.
const address = addressOf(env('KEYS_URL'));
const password = /^[!-~]{32,}$/.exec(env('KEYS_PASSWORD') ?? '')?.[0];
const kept = (env('KEYS_SERVICES') ?? '').split(',').map((name) => name.trim());

export type Service = 'anthropic' | 'stripe' | 'revenuecat' | 'expo' | 'whoop' | 'oura';

/** Whether the key of this service is with the Worker. */
export const isKept = (service: Service) => kept.includes(service);

/** Whether this service can be used. `key`: the one that is here, when it is not with the Worker. */
export const isOn = (service: Service, key: string | undefined) =>
  isKept(service) ? Boolean(address && password) : Boolean(key);

function ask(path: string, init: RequestInit = {}): Promise<Response> {
  if (!address || !password) throw new Error('KEYS_URL or KEYS_PASSWORD is missing or wrong');
  const headers = new Headers(init.headers);
  headers.delete('authorization');
  headers.delete('x-api-key');
  headers.set('x-zella-key', password);
  // The password goes to this address and to no other that it may point to.
  return fetch(address + path, { ...init, headers, redirect: 'manual' });
}

/** The `fetch` for this service: the same request, with the key put on the way. */
export function fetchOf(
  service: Service,
): (url: string | URL | Request, init?: RequestInit) => Promise<Response> {
  if (!isKept(service)) return (url, init) => fetch(url, init);
  return (url, init) => {
    const { pathname, search } = new URL(url instanceof Request ? url.url : url);
    return ask(`/${service}${pathname}${search}`, init);
  };
}

/** Asks the Worker whether this really came from who it says. */
export async function isTrue(
  service: 'stripe' | 'revenuecat',
  body: string,
  headers?: HeadersInit,
): Promise<boolean> {
  const response = await ask(`/check/${service}`, {
    method: 'POST',
    body,
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  // Not the same as "no": whoever sent it has to send it again.
  if (!response.ok) throw new Error(`keys: ${response.status}`);
  return (await response.json()).ok === true;
}
