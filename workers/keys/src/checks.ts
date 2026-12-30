// Answers of yes or no about who sent something, so the secret that proves it stays here.

const bytes = (text: string) => new TextEncoder().encode(text);

/** Compared in the same time whatever the difference. */
export async function isSame(given: string, right: string): Promise<boolean> {
  const [a, b] = await Promise.all(
    [given, right].map((text) => crypto.subtle.digest('SHA-256', bytes(text))),
  );
  return crypto.subtle.timingSafeEqual(a, b);
}

/** Typed by hand: a space after the comma is not part of a secret, and only spaces are not one. */
const listOf = (secrets: string) =>
  secrets
    .split(',')
    .map((secret) => secret.trim())
    .filter(Boolean);

const TOLERANCE_S = 300;

/** Did Stripe sign this? `secrets`: one for each address registered there, separated by commas. */
export async function isFromStripe(
  body: string,
  header: string,
  secrets: string,
): Promise<boolean> {
  const parts = header.split(',').map((part) => part.trim().split('='));
  const time = parts.find(([name]) => name === 't')?.[1] ?? '';
  const signatures = parts.filter(([name]) => name === 'v1').map(([, value]) => value ?? '');
  if (!/^\d+$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > TOLERANCE_S) return false;
  for (const secret of listOf(secrets)) {
    const key = await crypto.subtle.importKey(
      'raw',
      bytes(secret),
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    const mac = await crypto.subtle.sign('HMAC', key, bytes(`${time}.${body}`));
    const right = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
    for (const signature of signatures) if (await isSame(signature, right)) return true;
  }
  return false;
}
