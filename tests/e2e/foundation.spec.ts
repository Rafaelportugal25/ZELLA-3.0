import { expect, test } from './fixtures';

const TABS = ['home', 'events', 'communities', 'plan'];

test('opens on home and reaches every tab', async ({ page }) => {
  await page.goto('/');
  for (const tab of TABS) {
    await page.getByTestId(`tab-${tab}`).click();
    await expect(page.getByTestId(`screen-${tab}`)).toBeVisible();
    await expect(page).toHaveURL(new RegExp(`/${tab}$`));
    await expect(page.getByTestId(`tab-${tab}`)).toHaveAttribute('aria-selected', 'true');
  }
});

for (const tab of TABS) {
  test(`opens /${tab} directly`, async ({ page }) => {
    await page.goto(`/${tab}`);
    await expect(page.getByTestId(`screen-${tab}`)).toBeVisible();
  });
}

test('"+" opens the create sheet without leaving the tab', async ({ page }) => {
  await page.goto('/events');
  await page.getByTestId('tab-create').click();
  await expect(page.getByTestId('sheet')).toBeVisible();
  await expect(page).toHaveURL(/\/events$/);
  await page.getByTestId('create-post').click();
  await expect(page.getByTestId('sheet')).toHaveCount(0);
  await expect(page.getByTestId('screen-post-new')).toBeVisible();
});

test('"+" leads to the workout screen, and back returns to the tab', async ({ page }) => {
  await page.goto('/events');
  await page.getByTestId('tab-create').click();
  await page.getByTestId('create-workout').click();
  await expect(page.getByTestId('screen-activity-new')).toBeVisible();
  await page.getByTestId('header-back').click();
  await expect(page.getByTestId('screen-events')).toBeVisible();
});

test('sheet closes by button, backdrop, Escape and drag', async ({ page }) => {
  await page.goto('/home');
  const sheet = page.getByTestId('sheet');
  const open = async () => {
    await page.getByTestId('tab-create').click();
    await expect(sheet).toBeVisible();
    // Wait for the entrance spring to settle before touching the sheet.
    let last = -1;
    await expect
      .poll(async () => {
        const y = (await sheet.boundingBox())?.y ?? -1;
        const still = Math.abs(y - last) < 0.5;
        last = y;
        return still;
      })
      .toBe(true);
  };

  await open();
  await page.getByTestId('sheet-close').click();
  await expect(sheet).toHaveCount(0);

  await open();
  await page.getByTestId('sheet-backdrop').click({ position: { x: 195, y: 60 } });
  await expect(sheet).toHaveCount(0);

  await open();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);

  await open();
  const box = (await sheet.boundingBox())!;
  await page.mouse.move(195, box.y + 14);
  await page.mouse.down();
  await page.mouse.move(195, box.y + 250, { steps: 10 });
  await page.mouse.up();
  await expect(sheet).toHaveCount(0);
});

test('catalog shows both themes and the chosen theme survives a reload', async ({ page }) => {
  await page.goto('/settings');
  for (let tap = 0; tap < 5; tap++) await page.getByTestId('app-version').click();
  const screen = page.getByTestId('screen-dev-ui');
  await expect(page.getByTestId('panel-dark')).toBeVisible();
  await expect(page.getByTestId('panel-light')).toBeVisible();
  await expect(screen).toHaveCSS('background-color', 'rgb(5, 11, 24)');

  await screen.getByRole('button', { name: 'Claro' }).click();
  await expect(screen).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.reload();
  await expect(screen).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByTestId('header-back').click(); // The reload cleared the way back.
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

test.describe('short screen', () => {
  test.use({ viewport: { width: 390, height: 420 } });

  for (const [speed, step] of [
    ['slow', 3],
    ['fast', 400],
  ] as const) {
    test(`tab bar leaves on ${speed} scroll down and returns on scroll up`, async ({ page }) => {
      await page.goto('/home');
      const bar = page.getByTestId('tab-bar');
      // The bar mounts before the lazy-loaded screen; there is nothing to scroll until then.
      await expect(page.getByTestId('greeting')).toBeVisible();
      await expect(bar).toBeInViewport();
      await page.mouse.move(195, 150);
      for (let y = 0; y < 100; y += step) {
        await page.mouse.wheel(0, step);
        await page.waitForTimeout(20);
      }
      await expect(bar).not.toBeInViewport();
      await page.mouse.wheel(0, -40);
      await expect(bar).toBeInViewport();
    });
  }
});

test('unknown links lead back home', async ({ page }) => {
  await page.goto('/nao-existe');
  await expect(page.getByTestId('screen-not-found')).toBeVisible();
  await page.getByRole('button', { name: 'Ir para o início' }).click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

test('wide windows show the phone frame and keep the sheet inside it', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/home');
  const phone = (await page.getByTestId('phone-frame').boundingBox())!;
  expect(Math.round(phone.width)).toBe(392); // 390 + 1 px border on each side
  await page.getByTestId('tab-create').click();
  await expect(page.getByTestId('sheet')).toBeVisible();
  const sheet = (await page.getByTestId('sheet').boundingBox())!;
  expect(sheet.x).toBeGreaterThanOrEqual(phone.x);
  expect(sheet.x + sheet.width).toBeLessThanOrEqual(phone.x + phone.width);
});
