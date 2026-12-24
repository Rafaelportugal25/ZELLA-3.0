import { expect, test as base } from '@playwright/test';

/** Every test fails if the page logs a console error, a warning or throws. */
export const test = base.extend<{ cleanConsole: void; signedIn: boolean }>({
  /** Starts as Gabriel, unless the test is about signing in. */
  signedIn: [true, { option: true }],
  page: async ({ page, signedIn }, provide) => {
    if (signedIn) {
      await page.addInitScript(() => {
        if (localStorage.getItem('zella.session')) return;
        const state = {
          userId: 'u_gabriel',
          onboarded: true,
          account: null,
          accountEmail: null,
          profile: {},
        };
        localStorage.setItem('zella.session', JSON.stringify({ state, version: 1 }));
      });
    }
    await provide(page);
  },
  cleanConsole: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type())) problems.push(message.text());
      });
      page.on('pageerror', (error) => problems.push(String(error)));
      await use();
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
