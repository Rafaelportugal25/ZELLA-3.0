import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

/** The six journeys of the demo (APP.md, 14.4). Each one starts at the welcome screen. */
test.use({ signedIn: false });

const EVENT = 'e_meia_orla';
const TODAY = 'e_simulado_box_barra';
const CLUB = 'c_rio_hibrido';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('welcome-demo').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

/** Turns on "Simular ZELLA Pro" in the settings, reached from the profile. */
async function simulatePro(page: Page) {
  await page.goto('/profile/me');
  await page.getByTestId('profile-settings').click();
  const pro = page.getByTestId('simulate-pro');
  await expect(pro).toHaveAttribute('aria-checked', 'false');
  await pro.click();
  await expect(page.getByTestId('settings-pro')).toContainText('Ativo');
  await expect(pro).toHaveAttribute('aria-checked', 'true');
}

test('1. kudos on a post stays after a reload', async ({ page }) => {
  const kudos = page.getByTestId(/^kudos-p_/).first();
  const id = (await kudos.getAttribute('data-testid'))!;
  await expect(kudos).toHaveAttribute('aria-pressed', 'false');
  await kudos.click();
  await expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(800); // The simulated network answers in up to 700 ms.
  await page.reload();
  await expect(page.getByTestId(id)).toHaveAttribute('aria-pressed', 'true');
});

test('2. "Eu vou" puts the event in the agenda and on the profile', async ({ page }) => {
  await page.getByTestId('tab-events').click();
  await page.getByTestId(`featured-${EVENT}`).click();
  await page.getByTestId('event-go').click();
  await expect(page.getByText('Presença confirmada')).toBeVisible();
  await page.goto('/agenda');
  await expect(page.getByTestId(`agenda-${EVENT}`)).toBeVisible();
  await page.goto('/profile/me?tab=resume');
  await expect(page.getByTestId('next-events').getByTestId(`event-${EVENT}`)).toBeVisible();
});

test('3. a published workout tops the feed and adds points to the community', async ({ page }) => {
  const points = async () => {
    await page.goto('/dev/data');
    return page.getByTestId('data-ranking').innerText();
  };
  const before = await points();
  await page.goto('/home');
  await page.getByTestId('tab-create').click();
  await page.getByTestId('create-workout').click();
  await page.getByTestId('time-h').fill('1');
  await page.getByTestId('field-distance').fill('12');
  await page.getByTestId('workout-title').fill('Rodagem na orla');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast')).toContainText('para suas comunidades');
  await expect(page.getByTestId(/^post-/).first()).toContainText('Rodagem na orla');
  expect(await points()).not.toBe(before);
  await page.goto(`/community/${CLUB}`);
  await expect(page.getByTestId('screen-community')).toBeVisible();
});

test('4. Coach: tired today, apply the new plan, then undo', async ({ page }) => {
  await simulatePro(page);
  await page.goto('/plan');
  const title = page.getByTestId('plan-title');
  await expect(title).not.toHaveText('');
  const before = await title.innerText();
  await page.getByTestId('plan-coach').click();
  await page.getByRole('button', { name: 'Estou cansado hoje' }).click();
  await page.getByTestId('coach-apply').click();
  await expect(page.getByText('Plano atualizado')).toBeVisible();
  await page.getByTestId('coach-plan').click();
  await expect(title).not.toHaveText(before);
  await expect(page.getByTestId('screen-coach')).toHaveCount(0);
  await page.goto('/coach');
  await page.getByTestId('coach-undo').click();
  await expect(page.getByText('Plano como estava antes')).toBeVisible();
  await page.goto('/plan');
  await expect(title).toHaveText(before);
});

test('5. "Simular ZELLA Pro" takes the gate out of the plan', async ({ page }) => {
  await page.getByTestId('tab-plan').click();
  // The Home, still open behind, has a gate of its own.
  await expect(page.getByTestId('screen-plan').getByTestId('pro-gate')).toHaveCount(1);
  await simulatePro(page);
  await page.goto('/plan');
  await expect(page.getByTestId('plan-adjustment')).toBeVisible();
  await expect(page.getByTestId('pro-gate')).toHaveCount(0);
});

test("6. check-in at today's event ends in the success animation", async ({ page }) => {
  await page.goto(`/event/${TODAY}`);
  await page.getByTestId('event-checkin').click();
  await page.getByTestId('checkin-confirm').click();
  await expect(page.getByTestId('checkin-success')).toContainText(/\+\d+ pontos para/);
});
