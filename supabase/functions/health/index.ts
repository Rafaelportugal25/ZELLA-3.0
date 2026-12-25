// Whether ZELLA is working. Public, and says nothing but yes or no for each part.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

/** Many people asking at once cost one question to the database. */
const KEEP_MS = 30_000;
let last: { at: number; parts: Record<string, boolean> } | undefined;

Deno.serve(async () => {
  if (!last || Date.now() - last.at > KEEP_MS) {
    const { data, error } = await admin.rpc('health');
    last = {
      at: Date.now(),
      parts: error ? { database: false } : (data as Record<string, boolean>),
    };
  }
  const ok = Object.values(last.parts).every(Boolean);
  return Response.json(
    { ok, ...last.parts },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
});
