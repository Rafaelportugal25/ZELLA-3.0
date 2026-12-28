import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2.121.0';

const url = Deno.env.get('SUPABASE_URL')!;
const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** The key of the server. Passes over the rules of the database: only for what the server decides. */
export const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, options);

/** An answer that the app knows how to show. */
export class Refusal extends Error {
  constructor(
    readonly code: string,
    readonly status = 400,
  ) {
    super(code);
  }
}

/** Runs a function of the database. Its refusals (`P0001`) go to the person as they are. */
export async function call<T>(
  name: string,
  args: Record<string, unknown> = {},
  client: SupabaseClient = admin,
): Promise<T> {
  const { data, error } = await client.rpc(name, args);
  if (error?.code === 'P0001') throw new Refusal(error.message);
  if (error) throw new Error(`${name}: ${error.code}`);
  return data as T;
}

/** Who is asking, checked by the server of accounts, and a client that acts as them. */
export async function personOf(request: Request): Promise<{ user: User; db: SupabaseClient }> {
  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
  const { data } = await admin.auth.getUser(token);
  if (!data.user) throw new Refusal('signed_out', 401);
  const db = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    ...options,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  // A session that ended, or that lacks the second factor, is refused by the database.
  await call('check_session', {}, db);
  return { user: data.user, db };
}

/** Only the database calls these functions, with a key that only the two know. */
export const isCron = async (request: Request) =>
  (await call<boolean>('is_cron_key', { key: request.headers.get('x-cron-key') ?? '' })) === true;
