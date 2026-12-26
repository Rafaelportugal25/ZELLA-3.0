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

/** The site to come back to: the one that asked, or the main one when it was the app of the phone. */
export const siteOf = (request: Request) => {
  const origin = request.headers.get('origin') ?? '';
  if (!allowed[0]) throw new Error('APP_ORIGINS is missing');
  return allowed.includes(origin) ? origin : allowed[0];
};
