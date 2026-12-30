// The Worker of the keys (workers/keys) in the real runtime of Cloudflare, with pretend secrets.
// Nothing leaves this computer: every call that it makes ends in `outbound`.
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';

export const SECRETS = {
  KEYS_PASSWORD: 'local-password-of-the-keys-worker-0000',
  ANTHROPIC_API_KEY: 'local-anthropic',
  STRIPE_SECRET_KEY: 'rk_test_local',
  // Two addresses at Stripe, as there will be.
  STRIPE_WEBHOOK_SECRET: 'whsec_other,whsec_local',
  REVENUECAT_SECRET_KEY: 'local-revenuecat',
  REVENUECAT_WEBHOOK_AUTH: 'local',
  EXPO_ACCESS_TOKEN: 'local-expo',
  WHOOP_CLIENT_SECRET: 'local-whoop',
  OURA_CLIENT_SECRET: 'local-oura',
};

/** `bound`: the names in wrangler.jsonc. `secrets`: what is really in the store. */
export async function startWorker({ outbound, secrets = SECRETS, bound, onLog, ...rest }) {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('../../workers/keys/src/index.ts', import.meta.url))],
    bundle: true,
    format: 'esm',
    write: false,
  });
  const names = bound ?? Object.keys(SECRETS);
  const worker = new Miniflare(
    convertV4MiniflareOptions({
      ...rest,
      modules: true,
      script: outputFiles[0].text,
      compatibilityDate: '2026-12-17',
      secretsStoreSecrets: Object.fromEntries(
        names.map((name) => [name, { store_id: 'local', secret_name: name }]),
      ),
      outboundService: outbound,
      ...(onLog && { handleStructuredLogs: ({ message }) => onLog(message) }),
    }),
  );
  await worker.ready;
  for (const name of names) {
    if (secrets[name]) await (await worker.getSecretsStoreSecretAPI(name))().create(secrets[name]);
  }
  return worker;
}
