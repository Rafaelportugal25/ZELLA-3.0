import { routes } from '../../src/config/routes';
import { expect, test } from './fixtures';

test.use({ signedIn: false });

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('welcome-demo').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

for (const { path, screen } of routes) {
  test(`${path} opens`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByTestId(`screen-${screen}`)).toBeVisible();
  });
}

// The catalog shows every button on purpose.
for (const { path, screen } of routes.filter(({ screen }) => !screen.startsWith('dev-'))) {
  test(`${path} has at most one main action`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByTestId(`screen-${screen}`)).toBeVisible();
    // The content arrives after the simulated network.
    await page.waitForTimeout(1200);
    const main = page.locator('[data-testid^="cta-primary"]:visible');
    expect(await main.count()).toBeLessThanOrEqual(1);
  });
}
