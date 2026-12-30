// Notices for the phones, through the service of Expo. The database says who, what and when; this only
// carries, and tells the database what arrived and which phones no longer exist.
import { call, isCron } from '../_shared/admin.ts';
import { fetchOf } from '../_shared/keys.ts';

const BASE = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push';
const token = Deno.env.get('EXPO_ACCESS_TOKEN');
/** The most that the service takes at once. */
const AT_ONCE = 100;
const ROUNDS = 20;
const DAY_S = 86_400;

interface Notice {
  id: number;
  claim: string;
  to: string[];
  title: string;
  body: string;
  href: string;
  topic: string;
}
interface Ticket {
  status: 'ok' | 'error';
  id?: string;
  details?: { error?: string };
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetchOf('expo')(`${BASE}/${path}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : null),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`expo: ${response.status}`);
  return (await response.json()).data as T;
}

/** Tags are seen by the system of the phone: a short code, and not who or what it is about. */
async function tagOf(topic: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(topic));
  return [...new Uint8Array(hash)]
    .slice(0, 12)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function send(notices: Notice[]) {
  const mail = [];
  for (const notice of notices) {
    const tag = await tagOf(notice.topic);
    for (const to of notice.to) {
      mail.push({
        notice,
        to,
        message: {
          to,
          title: notice.title,
          body: notice.body,
          data: { href: notice.href },
          sound: 'default',
          channelId: 'default',
          ttl: DAY_S,
          collapseId: tag,
          tag,
        },
      });
    }
  }
  const tickets: { id: string; token: string }[] = [];
  const dead: string[] = [];
  const again = new Set<Notice>();
  for (let i = 0; i < mail.length; i += AT_ONCE) {
    const part = mail.slice(i, i + AT_ONCE);
    try {
      const answers = await post<Ticket[]>(
        'send',
        part.map(({ message }) => message),
      );
      part.forEach(({ to, notice }, n) => {
        const { status, id, details } = answers[n] ?? {};
        if (status === 'ok' && id) tickets.push({ id, token: to });
        else if (details?.error === 'DeviceNotRegistered') dead.push(to);
        else {
          console.error(JSON.stringify({ push: 'refused', reason: details?.error ?? 'unknown' }));
          // To send again would ring twice on the other phones of this person.
          if (notice.to.length === 1 && details?.error === 'MessageRateExceeded') again.add(notice);
        }
      });
    } catch (error) {
      console.error(JSON.stringify({ push: 'out', reason: (error as Error).message.slice(0, 40) }));
      part.forEach(({ notice }) => again.add(notice));
    }
  }
  const key = ({ id, claim }: Notice) => ({ id, claim });
  await call('push_done', {
    sent: notices.filter((notice) => !again.has(notice)).map(key),
    later: [...again].map(key),
    tickets,
    dead,
  });
}

/** About fifteen minutes later the service knows whether each phone still has the app. */
async function readReceipts() {
  const ids = await call<string[]>('push_receipts_due');
  if (ids.length === 0) return;
  const receipts = await post<Record<string, Ticket>>('getReceipts', { ids });
  const dead = ids.filter((id) => receipts[id]?.details?.error === 'DeviceNotRegistered');
  for (const { status, details } of Object.values(receipts)) {
    if (status === 'error' && details?.error !== 'DeviceNotRegistered') {
      console.error(JSON.stringify({ push: 'lost', reason: details?.error ?? 'unknown' }));
    }
  }
  await call('push_receipts_done', { seen: Object.keys(receipts), dead });
}

Deno.serve(async (request) => {
  if (!(await isCron(request))) return Response.json({ error: 'not_allowed' }, { status: 403 });
  let count = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const notices = await call<Notice[]>('push_claim');
    if (notices.length === 0) break;
    count += notices.length;
    await send(notices);
  }
  await readReceipts().catch((error) =>
    console.error(
      JSON.stringify({ push: 'receipts', reason: (error as Error).message.slice(0, 40) }),
    ),
  );
  return Response.json({ count });
});
