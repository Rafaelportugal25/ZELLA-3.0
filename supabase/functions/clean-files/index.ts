// Erases the photos that nothing uses any more, once a day, and what arrived pretending to be a photo,
// every minute. Called by the database.
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';

import { fieldsOf } from '../_shared/http.ts';
import { isJpeg, PHOTO_HEAD } from '../_shared/photo.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

interface Sent {
  id: string;
  bucket: string;
  path: string;
}

/** `null` when the Storage did not answer: the next turn looks again. */
async function isPhoto({ bucket, path }: Sent): Promise<boolean | null> {
  const response = await fetch(`${url}/storage/v1/object/authenticated/${bucket}/${path}`, {
    headers: { Authorization: `Bearer ${key}`, apikey: key, Range: `bytes=0-${PHOTO_HEAD - 1}` },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  if (!response?.ok) {
    await response?.body?.cancel();
    return null;
  }
  const bytes = await response.arrayBuffer().catch(() => null);
  return bytes && isJpeg(new Uint8Array(bytes));
}

async function checkFiles() {
  const { data, error } = await admin.rpc('files_to_check');
  if (error) throw new Error(error.code);
  const files = data as Sent[];
  const seen: string[] = [];
  let refused = 0;
  for (let i = 0; i < files.length; i += 10) {
    await Promise.all(
      files.slice(i, i + 10).map(async (file) => {
        const good = await isPhoto(file);
        if (good === null) return;
        if (!good) {
          const { error: failed } = await admin.storage.from(file.bucket).remove([file.path]);
          if (failed) return;
          refused += 1;
        }
        seen.push(file.id);
      }),
    );
  }
  const { error: unmarked } = await admin.rpc('mark_checked', { files: seen });
  if (unmarked) throw new Error(unmarked.code);
  return { checked: seen.length, refused };
}

Deno.serve(async (request) => {
  const { data: allowed } = await admin.rpc('is_cron_key', {
    key: request.headers.get('x-cron-key') ?? '',
  });
  if (allowed !== true) return Response.json({ error: 'not_allowed' }, { status: 403 });

  const { job } = await fieldsOf(request);
  if (job === 'check') {
    return checkFiles().then(
      (done) => Response.json(done),
      () => Response.json({ error: 'unknown' }, { status: 500 }),
    );
  }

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
