/** Who may call from a browser. The apps of the phone send no origin. */
const isLocal = /^http:\/\/(kong|localhost|127\.0\.0\.1|supabase_kong)/.test(
  Deno.env.get('SUPABASE_URL') ?? '',
);
const allowed = (
  Deno.env.get('APP_ORIGINS') ??
  (isLocal ? 'http://localhost:4173,http://localhost:4174,http://localhost:8081' : '')
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

export function corsFor(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') ?? '';
  return allowed.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

export const answer = (request: Request, status: number, body: unknown) =>
  Response.json(body, { status, headers: { ...corsFor(request), 'Cache-Control': 'no-store' } });

/** What came, up to this size, or null. Who has not shown who they are does not make us keep more. */
export async function textOf(request: Request, most = 1_000_000): Promise<string | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of request.body ?? []) {
    size += part.length;
    if (size > most) return null;
    parts.push(part);
  }
  return new TextDecoder().decode(await new Blob(parts as BlobPart[]).arrayBuffer());
}

/** The fields that came, or none: `null`, broken text and too much of it too. */
export const fieldsOf = async (request: Request): Promise<Record<string, unknown>> => {
  try {
    const body: unknown = JSON.parse((await textOf(request)) ?? '');
    return body !== null && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

/** The site to come back to: the one that asked, or the main one when it was the app of the phone. */
export const siteOf = (request: Request) => {
  const origin = request.headers.get('origin') ?? '';
  if (!allowed[0]) throw new Error('APP_ORIGINS is missing');
  return allowed.includes(origin) ? origin : allowed[0];
};
