import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

/** The bell of the Home says how many are unread. */
const bell = (page: Page) => page.getByTestId('home-notifications');
const LUCAS = 'u_lucas';

test('notifications: grouped, one leads to its content and stays read', async ({ page }) => {
  await page.goto('/home');
  await expect(bell(page)).toContainText('5');
  await bell(page).click();
  const screen = page.getByTestId('screen-notifications');
  await expect(screen.getByText('Esta semana')).toBeVisible();
  await expect(page.getByTestId(/^unread-nt_/)).toHaveCount(5);
  await page.getByTestId('notification-nt_4').click();
  await expect(page.getByTestId('screen-community')).toBeVisible();
  await page.goto('/notifications');
  await expect(page.getByTestId(/^unread-nt_/)).toHaveCount(4);

  await page.getByTestId('mark-all-read').click();
  await expect(page.getByText('Tudo lido')).toBeVisible();
  await expect(page.getByTestId(/^unread-nt_/)).toHaveCount(0);
  await expect(page.getByTestId('mark-all-read')).toHaveCount(0);
  await page.goto('/home');
  await expect(page.getByTestId('greeting')).toContainText('Gabriel');
  await expect(bell(page)).not.toContainText(/\d/);
});

test('notifications: a request is answered in place and joins the network', async ({ page }) => {
  await page.goto('/notifications');
  await page.getByTestId(`accept-${LUCAS}`).click();
  await expect(page.getByText('Conexão aceita')).toBeVisible();
  await expect(page.getByText('Agora vocês estão conectados.')).toBeVisible();
  await expect(page.getByTestId(`decline-${LUCAS}`)).toHaveCount(0);
  await page.goto('/people?tab=network');
  await expect(page.getByTestId(`person-${LUCAS}`)).toBeVisible();
});

test('a kind of notification turned off leaves the list and the bell', async ({ page }) => {
  await page.goto('/settings');
  await page.getByTestId('notice-kudos').click();
  await expect(page.getByTestId('notice-kudos')).toHaveAttribute('aria-checked', 'false');
  await page.goto('/notifications');
  await expect(page.getByTestId('notification-nt_4')).toBeVisible();
  await expect(page.getByTestId('notification-nt_5')).toHaveCount(0);
  await page.goto('/home');
  await expect(bell(page)).toContainText('4');
});

test('search: tabs, an empty tab points to the others, and the history stays', async ({ page }) => {
  await page.goto('/search');
  const field = page.getByTestId('search-field');
  await expect(field).toBeFocused();
  await field.fill('juliana');
  await expect(page.getByTestId('results-people')).toContainText('Juliana');
  await page.getByTestId('segment-events').click();
  await expect(page.getByText('Nada aqui para “juliana”')).toBeVisible();
  await page.getByTestId('search-other').click();
  await page.getByTestId('person-u_juliana').click();
  await expect(page.getByTestId('screen-profile')).toBeVisible();

  await page.goto('/search');
  await page.getByTestId('recent-juliana').click();
  await expect(page.getByTestId('results-people')).toContainText('Juliana');
  await field.fill('');
  await page.getByRole('button', { name: 'Apagar juliana do histórico' }).click();
  await expect(page.getByTestId('recent-searches')).toHaveCount(0);

  await page.getByTestId('idea-Beach tennis').click();
  for (const tab of ['people', 'communities', 'events', 'posts']) {
    await page.getByTestId(`segment-${tab}`).click();
    await expect(page.getByTestId(`results-${tab}`)).toBeVisible();
  }
  await field.fill('zzzz');
  await expect(page.getByText('Nada aqui para “zzzz”')).toBeVisible();
  await page.getByTestId('search-clear').click();
  await expect(field).toHaveValue('');
});

test('settings: theme and miles stay after a reload', async ({ page }) => {
  await page.goto('/settings');
  const screen = page.getByTestId('screen-settings');
  await expect(screen).toHaveCSS('background-color', 'rgb(5, 11, 24)');
  await page.getByTestId('segment-light').click();
  await expect(screen).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await page.getByTestId('segment-mi').click();
  await page.reload();
  await expect(screen).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(page.getByTestId('segment-mi')).toHaveAttribute('aria-selected', 'true');
  await page.goto('/activity/a_gabriel_pr_10k');
  await expect(page.getByTestId('activity-metrics')).toContainText('6,2');
  await expect(page.getByTestId('activity-metrics')).toContainText('/mi');
});

test('settings: every line leads somewhere', async ({ page }) => {
  await page.goto('/settings');
  for (const [id, screen] of [
    ['settings-edit', 'profile-edit'],
    ['settings-privacy', 'settings-privacy'],
    ['settings-devices', 'devices'],
    ['settings-pro', 'pro'],
  ]) {
    await page.getByTestId(id).click();
    await expect(page.getByTestId(`screen-${screen}`)).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId('screen-settings')).toBeVisible();
  }
  for (const [id, text] of [
    ['settings-help', 'De onde vem a recuperação?'],
    ['settings-terms', 'versão de demonstração'],
    ['settings-policy', 'Sua senha não é guardada.'],
  ]) {
    await page.getByTestId(id).click();
    await expect(page.getByTestId('sheet')).toContainText(text);
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('sheet')).toHaveCount(0);
  }
});

test('restoring the demo asks first and brings everything back', async ({ page }) => {
  await page.goto('/settings');
  await page.getByTestId('simulate-pro').click();
  await expect(page.getByTestId('settings-pro')).toContainText('Ativo');
  await page.getByTestId('restore-demo').click();
  await page.getByRole('button', { name: 'Manter como está' }).click();
  await expect(page.getByTestId('sheet')).toHaveCount(0);
  await expect(page.getByTestId('settings-pro')).toContainText('Ativo');
  await page.getByTestId('restore-demo').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByText('Demonstração restaurada')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByTestId('settings-pro')).toContainText('Plano grátis');
});

test('privacy: who sees each part is saved, and a muted person comes back', async ({ page }) => {
  await page.goto('/settings/privacy');
  await expect(page.getByTestId('muted')).toContainText('Você não silenciou ninguém');
  await page.getByTestId('see-records-private').click();
  await page.waitForTimeout(800); // The simulated network answers in up to 700 ms.
  await page.goto('/profile/me?tab=records');
  await expect(page.getByTestId('profile-who')).toBeVisible();

  await page.goto('/home');
  await page
    .getByTestId(/^more-p_/)
    .first()
    .click();
  await page.getByTestId('menu-mute').click();
  await expect(page.getByTestId('toast')).toContainText('Você não verá mais');
  await page.goto('/settings/privacy');
  await page.getByTestId(/^unmute-/).click();
  await expect(page.getByText(/Os posts de .* voltaram/)).toBeVisible();
  await expect(page.getByTestId('muted')).toContainText('Você não silenciou ninguém');
});
