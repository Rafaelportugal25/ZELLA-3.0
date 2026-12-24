import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 390, height: 844 },
    trace: process.env.CI ? 'on-first-retry' : 'off',
  },
  webServer: {
    command: 'npx serve dist -s -l 4173',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
});
