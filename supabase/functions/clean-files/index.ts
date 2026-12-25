// Erases the photos that nothing uses any more. Called once a day by the database.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

Deno.serve(async (request) => {
  const { data: allowed } = await admin.rpc('is_cron_key', {
    key: request.headers.get('x-cron-key') ?? '',
  });
  if (allowed !== true) return Response.json({ error: 'not_allowed' }, { status: 403 });

  let erased = 0;
  // Each turn erases what it was given, so the next list is another one.
  for (let turn = 0; turn < 20; turn++) {
    const { data, error } = await admin.rpc('orphan_files');
    if (error) return Response.json({ error: 'unknown', erased }, { status: 500 });
    const files = data as { bucket: string; path: string }[];
    if (files.length === 0) break;
    for (const bucket of new Set(files.map((file) => file.bucket))) {
      const paths = files.filter((file) => file.bucket === bucket).map((file) => file.path);
      const result = await admin.storage.from(bucket).remove(paths);
      if (result.error) return Response.json({ error: 'unknown', erased }, { status: 500 });
    }
    erased += files.length;
  }
  return Response.json({ erased });
});
