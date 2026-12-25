/** Who may call from a browser. The apps of the phone send no origin. */
const allowed = (
  Deno.env.get('APP_ORIGINS') ??
  'http://localhost:4173,http://localhost:4174,http://localhost:8081'
)
  .split(',')
  .map((origin) => origin.trim());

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
