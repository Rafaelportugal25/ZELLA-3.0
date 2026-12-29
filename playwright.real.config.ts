import { defineConfig } from '@playwright/test';

/** Real accounts against the local Supabase (`npm run db:start`). The demo has its own config. */
export default defineConfig({
  testDir: 'tests/real',
  // The people of these tests meet each other.
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report-real' }]],
  use: {
    // The day of the server is the one of Brazil.
    timezoneId: 'America/Sao_Paulo',
    baseURL: process.env.PROOF_URL ?? 'http://localhost:4174',
    viewport: { width: 390, height: 844 },
    actionTimeout: 15_000,
    trace: process.env.CI ? 'retain-on-failure' : 'off',
  },
  // The published site needs none of these.
  webServer: process.env.PROOF_URL
    ? undefined
    : [
        {
          command: 'npx serve dist-real -s -l 4174',
          url: 'http://localhost:4174',
          reuseExistingServer: true,
        },
        {
          command: 'node tests/real/fake-stripe.mjs',
          url: 'http://localhost:12111/test/state',
          reuseExistingServer: true,
        },
        {
          command: 'node tests/real/fake-claude.mjs',
          url: 'http://localhost:12112/test/calls',
          reuseExistingServer: true,
        },
        {
          command: 'node tests/real/fake-expo.mjs',
          url: 'http://localhost:12113/test/sent',
          reuseExistingServer: true,
        },
        {
          command: 'node tests/real/fake-makers.mjs',
          url: 'http://localhost:12114/test/state',
          reuseExistingServer: true,
        },
        {
          // Answers 401 to who has no password: it is up.
          command: 'node tests/real/keys.mjs',
          url: 'http://localhost:12115',
          reuseExistingServer: true,
        },
      ],
});
