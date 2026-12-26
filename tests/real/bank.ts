import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { PASSWORD, sql } from './world';

const API = 'http://127.0.0.1:54321';
const FAKE = 'http://127.0.0.1:12111/test';
/** The same keys in every local Supabase. */
const keys = Object.fromEntries(
  execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8' })
    .split('\n')
    .flatMap((line) => {
      const found = /^(\w+)="(.*)"$/.exec(line);
      return found ? [[found[1], found[2]]] : [];
    }),
) as { ANON_KEY: string; SERVICE_ROLE_KEY: string };

const json = { 'content-type': 'application/json' };

export interface Person {
  id: string;
  email: string;
  token: string;
}

/** Somebody ready to use the app, without going through the screens. */
export async function person(name: string): Promise<Person> {
  const email = `${name.toLowerCase()}-${randomUUID().slice(0, 8)}@example.com`;
  const made = await fetch(`${API}/auth/v1/admin/users`, {
    method: 'POST',
    headers: {
      ...json,
      apikey: keys.SERVICE_ROLE_KEY,
      authorization: `Bearer ${keys.SERVICE_ROLE_KEY}`,
    },
    body: JSON.stringify({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { name: `${name} Teste`, birth_date: '1990-01-01' },
    }),
  });
  const { id } = (await made.json()) as { id: string };
  if (!id) throw new Error(`No account for ${name}: ${made.status}`);
  sql(
    `update public.profiles set city='rj', neighborhood='Ipanema', sports='{run}', level='beginner', times='{early}', onboarded=true where id='${id}'`,
  );
  const entered = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { ...json, apikey: keys.ANON_KEY },
    body: JSON.stringify({ email, password: PASSWORD }),
  });
  const { access_token: token } = (await entered.json()) as { access_token: string };
  if (!token) throw new Error(`${name} did not get in: ${entered.status}`);
  return { id, email, token };
}

const post = async (path: string, token: string, body: unknown) => {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { ...json, apikey: keys.ANON_KEY, authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
  return (await response.json().catch(() => null)) as never;
};
export interface Answer {
  url?: string;
  ready?: boolean;
  isPro?: boolean;
  error?: string;
}
/** The function that takes money, as the app calls it. */
export const payments = (who: Person, body: unknown): Promise<Answer> =>
  post('/functions/v1/payments', who.token, body);
/** A function of the database, as the app calls it. */
export const rpc = <T>(who: Person, name: string, body: unknown = {}): Promise<T> =>
  post(`/rest/v1/rpc/${name}`, who.token, body);

/** The pretend Stripe. */
export async function bank<T = { status: number; body: unknown }>(
  action: string,
  body: unknown = {},
): Promise<T> {
  const response = await fetch(`${FAKE}/${action}`, { method: 'POST', body: JSON.stringify(body) });
  return (await response.json()) as T;
}
export interface Vault {
  charges: { id: string; refunded: boolean; payment_intent: string }[];
  intents: { id: string; metadata?: { order: string } }[];
  sessions: { id: string; status: string }[];
  transfers: { amount: string; destination: string; reversed: boolean; transfer_group: string }[];
  refunds: { payment_intent: string }[];
  subscriptions: { id: string; status: string; customer: string }[];
}
export const vault = () => bank<Vault>('state');

export const sessionOf = (url: string | undefined) => {
  const id = url?.split('/page/')[1];
  if (!id) throw new Error(`Not a payment page: ${url}`);
  return id;
};

/** One value from the local database. */
export const value = (query: string) => sql(query, true).trim();

/** What the clock of the database runs every hour. */
export async function chores() {
  const key = value(`select encode(value, 'hex') from app.secrets where name = 'cron'`);
  const response = await fetch(`${API}/functions/v1/payments-chores`, {
    method: 'POST',
    headers: { ...json, 'x-cron-key': key },
    body: '{}',
  });
  return (await response.json()) as Record<string, { done: number; failed: number }>;
}

/** A paid event, with somebody that Stripe approved. */
export async function paidEvent(organizer: Person, seats: number, price = 50) {
  const community = randomUUID();
  const event = randomUUID();
  sql(
    `insert into public.communities (id, name, kind, sports, city, neighborhood, description, founder_id) values ('${community}', 'Clube ${event.slice(0, 6)}', 'club', '{run}', 'rj', 'Ipanema', 'Treinos', '${organizer.id}'); insert into public.community_members (community_id, user_id, role) values ('${community}', '${organizer.id}', 'founder') on conflict do nothing`,
  );
  const answer = await rpc<{ message?: string }>(organizer, 'create_event', {
    id: event,
    input: {
      communityId: community,
      name: `Prova ${event.slice(0, 6)}`,
      sport: 'run',
      neighborhood: 'Ipanema',
      venue: 'Posto 9',
      startsAt: new Date(Date.now() + 5 * 86_400_000).toISOString(),
      level: 'all',
      description: 'Cinco quilômetros na orla.',
      capacity: seats + 1,
      price,
    },
  });
  if (answer && typeof answer === 'object') throw new Error(answer.message);
  const lot = value(`select id from public.event_lots where event_id = '${event}'`);
  // Who organizes has a place too, outside of the lot.
  sql(`update public.event_lots set quantity = ${seats} where id = '${lot}'`);
  return { event, lot, community };
}

export async function approvedSeller(name = 'Olga') {
  const organizer = await person(name);
  await payments(organizer, { action: 'sell' });
  const account = value(`select stripe_account from app.sellers where user_id = '${organizer.id}'`);
  await bank('approve', { account });
  await payments(organizer, { action: 'sell' });
  return { organizer, account };
}
