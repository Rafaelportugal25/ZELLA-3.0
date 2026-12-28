// Erases an account and its files. Asks for the password again: an open phone is not enough.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

import { call } from '../_shared/admin.ts';
import { answer, corsFor } from '../_shared/http.ts';
import { refund, stripe } from '../_shared/stripe.ts';

const BUCKETS = ['avatars', 'covers', 'posts', 'stories', 'chat'];
/** For accounts without a password (Apple, Google): how old the sign-in may be. */
const FRESH_MS = 10 * 60 * 1000;

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** Every path of a folder, whatever its depth. */
async function filesOf(bucket: string, folder: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 100, offset });
    if (error) {
      if (/not found/i.test(error.message)) return files; // The bucket does not exist yet.
      throw error;
    }
    for (const entry of data) {
      const path = `${folder}/${entry.name}`;
      // A folder has no id.
      files.push(...(entry.id === null ? await filesOf(bucket, path) : [path]));
    }
    if (data.length < 100) return files;
  }
}

/** Ends the subscription and gives back what can be given back. Nobody pays for an account that is gone. */
async function closePayments(person: string) {
  const { customer } = await call<{ customer: string | null }>('payer', { person });
  if (customer) {
    // Erasing the customer also cancels what they subscribe to. Already erased by a try that stopped halfway: fine.
    await stripe()
      .customers.del(customer)
      .catch((error: { code?: string }) => {
        if (error.code !== 'resource_missing') throw error;
      });
    await call('forget_customer', { person });
  }
  // The order outlives the account, so a refund that fails now is done by the hourly check.
  for (const order of await call<string[]>('refund_before_leaving', { person })) {
    await refund(order).catch((error) => console.error(`refund: ${error.code ?? error}`));
  }
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsFor(request) });
  if (request.method !== 'POST') return answer(request, 405, { error: 'not_allowed' });

  const token = request.headers.get('authorization')?.replace(/^Bearer /i, '') ?? '';
  const { data } = await admin.auth.getUser(token);
  const user = data.user;
  if (!user) return answer(request, 401, { error: 'signed_out' });

  // The password is not enough for who has a second factor.
  const asPerson = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { error: problem } = await asPerson.rpc('check_session');
  if (problem) return answer(request, 401, { error: problem.code === 'P0001' ? problem.message : 'unknown' });

  const { password } = (await request.json().catch(() => ({}))) as { password?: unknown };
  const hasPassword = user.identities?.some(({ provider }) => provider === 'email') ?? false;
  if (hasPassword) {
    if (typeof password !== 'string' || password === '') {
      return answer(request, 400, { error: 'invalid_credentials' });
    }
    // With the key of the server, it does not ask for the captcha that the app has nowhere to show.
    // So the tries are counted, or a program could guess it here.
    const { error: tooMany } = await admin.rpc('guess_password', { person: user.id });
    if (tooMany) {
      const limited = tooMany.message === 'rate_limited';
      return answer(request, limited ? 429 : 500, { error: limited ? 'rate_limited' : 'unknown' });
    }
    const visitor = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await visitor.auth.signInWithPassword({ email: user.email!, password });
    if (error) {
      const limited = error.status === 429;
      return answer(request, limited ? 429 : 403, {
        error: limited ? 'rate_limited' : 'invalid_credentials',
      });
    }
  } else if (Date.now() - Date.parse(user.last_sign_in_at ?? '') > FRESH_MS) {
    return answer(request, 403, { error: 'invalid_credentials' });
  }

  try {
    // Who sold seats of an event that has not happened cancels it first, and the money goes back.
    if (await call<boolean>('blocks_leaving', { person: user.id })) {
      return answer(request, 409, { error: 'has_sales' });
    }
    await closePayments(user.id);
  } catch (error) {
    console.error(String(error));
    return answer(request, 502, { error: 'unknown' });
  }

  // First the files: without the account nobody would know whose they were.
  for (const bucket of BUCKETS) {
    const files = await filesOf(bucket, user.id).catch(() => null);
    if (!files) return answer(request, 500, { error: 'unknown' });
    for (let i = 0; i < files.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(files.slice(i, i + 100));
      if (error) return answer(request, 500, { error: 'unknown' });
    }
  }
  // The ties to other people go in small steps, so nobody else has to wait.
  for (;;) {
    const { data: gone, error } = await admin.rpc('unlink_batch', { person: user.id });
    if (error) return answer(request, 500, { error: 'unknown' });
    if (gone === 0) break;
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return answer(request, 500, { error: 'unknown' });
  return answer(request, 200, { deleted: true });
});
