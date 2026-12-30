/** Everything that may be in the Secrets Store. Values are typed there by Rafael, and only there. */
export type SecretName =
  | 'KEYS_PASSWORD'
  | 'ANTHROPIC_API_KEY'
  | 'STRIPE_SECRET_KEY'
  | 'STRIPE_WEBHOOK_SECRET'
  | 'REVENUECAT_SECRET_KEY'
  | 'REVENUECAT_WEBHOOK_AUTH'
  | 'EXPO_ACCESS_TOKEN'
  | 'WHOOP_CLIENT_SECRET'
  | 'OURA_CLIENT_SECRET';

export class MissingSecret extends Error {
  constructor(readonly secret: SecretName) {
    super(`The secret ${secret} is not in the Secrets Store, not in wrangler.jsonc, or too short`);
  }
}

/** The one place that reads secrets. Read at each request, so a new value counts at once. */
export async function read(env: Env, name: SecretName): Promise<string> {
  const bindings: Partial<Record<SecretName, SecretsStoreSecret>> = env;
  // `get` fails when the store has no such secret.
  const value = await bindings[name]?.get().catch(() => undefined);
  // Typed by hand: a space or a line at the end is not part of it.
  const secret = value?.trim() ?? '';
  // The address of this Worker is public. A short password would be found by trying.
  if (secret.length < (name === 'KEYS_PASSWORD' ? 32 : 1)) throw new MissingSecret(name);
  return secret;
}
