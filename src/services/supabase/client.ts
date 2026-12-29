import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { z } from 'zod';

import { SUPABASE_KEY, SUPABASE_URL } from '@/config/backend';

import { rememberFaces } from '@/store/faces';
import { useSession } from '@/store/session';

import { ERROR_CODES, ServiceError, type ServiceErrorCode } from '../errors';
import './crypto';
import type { Database } from './database';
import { sessionStorage } from './storage';

export { newId } from './crypto';

const TIMEOUT_MS = 20_000;

/** A request with no answer must not hold the screen forever. */
const fetchWithLimit: typeof fetch = (input, init) => {
  const stop = new AbortController();
  // The coach thinks, and may think twice.
  const isCoach = String(input).endsWith('/functions/v1/coach');
  const timer = setTimeout(() => stop.abort(), isCoach ? TIMEOUT_MS * 2 : TIMEOUT_MS);
  init?.signal?.addEventListener('abort', () => stop.abort());
  return fetch(input, { ...init, signal: stop.signal }).finally(() => clearTimeout(timer));
};

let client: SupabaseClient<Database> | undefined;
/** Made at the first use: the demo never gets here. */
export const supabase = () =>
  (client ??= createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    auth: {
      storage: sessionStorage,
      flowType: 'pkce',
      // The callback screen reads the link itself, to show what went wrong.
      detectSessionInUrl: false,
    },
    global: { fetch: fetchWithLimit },
  }));

/** Above zero while this screen itself changes the account. */
let changing = 0;
export const isChanging = () => changing > 0;
export async function change<T>(action: () => Promise<T>): Promise<T> {
  changing++;
  try {
    return await action();
  } finally {
    changing--;
  }
}

const known = new Set<string>(ERROR_CODES);
const BY_SQLSTATE: Record<string, ServiceErrorCode> = {
  '42501': 'not_allowed',
  '22P02': 'not_found', // An address with an id that is not an id.
  PGRST116: 'not_found',
  PGRST301: 'signed_out',
  PGRST302: 'signed_out',
  PGRST303: 'signed_out',
};

/** What the database answered, in the words that the screens know. */
export function toServiceError(error: {
  code?: string;
  message: string;
  status?: number;
}): ServiceError {
  if (error instanceof ServiceError) return error;
  const { code = '', message, status } = error;
  // Turned on in another device, or the entry is halfway: the app asks for it before anything else.
  if (message === 'needs_code' && !isChanging()) useSession.setState({ needsCode: true });
  if (known.has(message)) return new ServiceError(message as ServiceErrorCode);
  if (BY_SQLSTATE[code]) return new ServiceError(BY_SQLSTATE[code]);
  if (status === 429) return new ServiceError('rate_limited');
  // Checks of the database: the form let something through.
  if (code.startsWith('22') || code.startsWith('23')) return new ServiceError('invalid');
  if (!code && /fetch|network|abort|load failed|timed? ?out/i.test(message)) {
    return new ServiceError('network');
  }
  return new ServiceError('unknown');
}

type Answer<T> = PromiseLike<{
  data: T;
  error: { code?: string; message: string } | null;
  status?: number;
}>;
let isClosed = false;
/** Another tab changed the account: nothing else may leave this one with the name of another person. */
export const closeClient = () => {
  isClosed = true;
};

/** Waits for the database. A failure always becomes a `ServiceError`. */
export async function ask<T>(request: Answer<T>): Promise<NonNullable<T>> {
  if (isClosed) throw new ServiceError('signed_out');
  let answer;
  try {
    answer = await request;
  } catch (error) {
    throw toServiceError(error as Error);
  }
  if (answer.error) throw toServiceError({ ...answer.error, status: answer.status });
  return answer.data as NonNullable<T>;
}

type Functions = Database['public']['Functions'];
type FunctionName = keyof Functions & string;
/** `null` and "missing" are the same for the database. */
type Args<Name extends FunctionName> = {
  [Key in keyof Functions[Name]['Args']]: Functions[Name]['Args'][Key] | null | undefined;
};

/** Runs an action of the database. */
export const run = <Name extends FunctionName>(name: Name, args?: Args<Name>) =>
  ask(
    supabase().rpc(name, args as never) as unknown as Answer<Functions[Name]['Returns']>,
  ) as Promise<NonNullable<Functions[Name]['Returns']>>;

/** Calls a function of the server, for what the database alone cannot do. */
export async function invoke<Result>(name: string, body: object): Promise<Result> {
  if (isClosed) throw new ServiceError('signed_out');
  const { data, error } = await supabase().functions.invoke(name, { body });
  if (!error) return data as Result;
  const answer = (error as { context?: unknown }).context;
  if (!(answer instanceof Response)) throw toServiceError({ message: 'network' });
  const { error: code } = (await answer.json().catch(() => ({}))) as { error?: string };
  throw toServiceError({ message: code ?? 'unknown' });
}

/**
 * The same answer without the items that cannot be read, or null when what is wrong is not inside a
 * list. One row that somebody else wrote never closes the whole list of everybody.
 */
export function withoutBroken(answer: unknown, paths: PropertyKey[][]): unknown {
  const broken = new Map<unknown[], Set<number>>();
  for (const path of paths) {
    let at: unknown = answer;
    let isInList = false;
    for (const step of path) {
      if (Array.isArray(at) && typeof step === 'number') {
        broken.set(at, (broken.get(at) ?? new Set()).add(step));
        isInList = true;
        break;
      }
      at = (at as Record<PropertyKey, unknown> | null)?.[step];
    }
    if (!isInList) return null;
  }
  const copy = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.filter((_, at) => !broken.get(value)?.has(at)).map(copy);
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([key, inside]) => [key, copy(inside)]));
  };
  return copy(answer);
}

/** Runs a reading, and checks that the answer has the shape the screens expect. */
export async function load<Name extends FunctionName, Schema extends z.ZodType>(
  schema: Schema,
  name: Name,
  args?: Args<Name>,
): Promise<z.output<Schema>> {
  const raw = await run(name, args);
  let answer = schema.safeParse(raw);
  if (!answer.success) {
    const paths = answer.error.issues.map((issue) => issue.path);
    // Where it failed, never what was in it.
    console.error(`${name}: ${paths.map((path) => path.join('.')).join(', ')}`);
    const rest = withoutBroken(raw, paths);
    if (rest !== null) answer = schema.safeParse(rest);
  }
  if (answer.success) {
    rememberFaces(answer.data);
    return answer.data;
  }
  throw new ServiceError('unknown');
}

/** The id of who is in the app, without going to the network. */
export async function myId(): Promise<string> {
  const { data, error } = await supabase().auth.getSession();
  if (!data.session) throw error ? toServiceError(error) : new ServiceError('signed_out');
  return data.session.user.id;
}
