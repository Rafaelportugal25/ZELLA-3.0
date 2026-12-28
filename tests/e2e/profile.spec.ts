import { readFileSync } from 'node:fs';

import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const reason = (page: Page) => page.getByTestId('pro-reason');
const back = (page: Page, screen: string) =>
  page.getByTestId(`screen-${screen}`).getByTestId('header-back').click();

test('the profile has its numbers, five parts and the way to each screen', async ({ page }) => {
  await page.goto('/profile/me');
  await expect(page.getByTestId('profile-name')).toHaveText('Gabriel Moura');
  await expect(page.getByTestId('profile-stats')).toContainText('1,5 miPassos');
  await expect(page.getByTestId('pinned-medal:m_founder')).toBeVisible();
  await expect(page.getByTestId('profile-health')).toContainText('87');
  await expect(page.getByTestId('post-grid')).toBeVisible();
  await page.getByTestId('chip-resume').click();
  await expect(page.getByTestId('resume-race')).toBeVisible();
  await expect(page.getByTestId('resume-club')).toContainText('hoje');
  await page.getByTestId('chip-records').click();
  await expect(page.getByTestId('profile-records')).toContainText('Verificado pelo relógio');
  await page.getByTestId('chip-medals').click();
  await expect(page.getByTestId('profile-medals')).toContainText('8 de 12');
  await page.getByTestId('chip-recommendations').click();
  await expect(page.getByTestId('person-u_andre')).toBeVisible();
  await expect(page.getByTestId('recommend')).toHaveCount(0);

  for (const [button, screen] of [
    ['profile-insights', 'insights'],
    ['profile-share', 'profile-card'],
    ['level-badge', 'xp'],
    ['open-people', 'people'],
    ['stat-races', 'agenda'],
  ]) {
    await page.getByTestId('screen-profile').getByTestId(button).click();
    await expect(page.getByTestId(`screen-${screen}`)).toBeVisible();
    await back(page, screen);
    await expect(page.getByTestId(`screen-${screen}`)).toHaveCount(0);
  }
});

test('editing the profile changes it everywhere and survives a reload', async ({ page }) => {
  await page.goto('/profile/me');
  await page.getByTestId('profile-edit').click();
  await page.getByTestId('profile-form-name').fill('');
  await page.getByTestId('publish').click();
  await expect(page.getByText('Escreva seu nome.')).toBeVisible();
  await page.getByTestId('profile-form-name').fill('Gabriel Lima');
  await page.getByTestId('profile-form-headline').fill('Hyrox · Rio');
  await page.getByTestId('profile-form-links').fill('https://gabriel.example.com/');
  await page.getByTestId('photo-1').click();
  await page.getByTestId('cover-1').click();
  await page.getByTestId('see-records-private').click();
  await page.getByTestId('publish').click();
  await expect(page.getByText('Perfil atualizado')).toBeVisible();
  await expect(page.getByTestId('profile-name')).toHaveText('Gabriel Lima');
  await page.reload();
  await expect(page.getByTestId('profile-name')).toHaveText('Gabriel Lima');
  await expect(page.getByText('gabriel.example.com')).toBeVisible();
  await page.getByTestId('chip-records').click();
  await expect(page.getByTestId('profile-who')).toHaveText('Só você vê esta parte.');
  await page.goto('/profile/card');
  await expect(page.getByTestId('athlete-card')).toContainText('Gabriel Lima');
});

test('leaving the edition with changes asks first', async ({ page }) => {
  await page.goto('/profile/me');
  await page.getByTestId('profile-edit').click();
  await page.getByTestId('profile-form-bio').fill('Nova bio');
  await back(page, 'profile-edit');
  await expect(page.getByTestId('confirm')).toBeVisible();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('screen-profile')).toBeVisible();
  await expect(page.getByText('Nova bio')).toHaveCount(0);
});

test('highlights: up to three, chosen by the person', async ({ page }) => {
  await page.goto('/profile/me');
  await page.getByTestId('pinned-edit').click();
  await expect(page.getByTestId('pin-medal:m_21k')).toBeDisabled();
  await page.getByTestId('pin-medal:m_founder').click();
  await page.getByTestId('pin-medal:m_21k').click();
  await page.getByTestId('pinned-save').click();
  await expect(page.getByText('Destaques atualizados')).toBeVisible();
  await expect(page.getByTestId('pinned-medal:m_21k')).toBeVisible();
  await expect(page.getByTestId('pinned-medal:m_founder')).toHaveCount(0);
  await page.getByTestId('pinned-medal:m_21k').click();
  await expect(page.getByTestId('profile-medals')).toBeVisible();
});

test('recommending a connection, changing it and taking it back', async ({ page }) => {
  await page.goto('/profile/u_andre');
  await page.getByTestId('chip-recommendations').click();
  await page.getByTestId('recommend').click();
  await page.getByTestId('recommend-text').fill('Puxa o ritmo do grupo inteiro.');
  await page.getByTestId('recommend-send').click();
  await expect(page.getByText('Recomendação publicada')).toBeVisible();
  await expect(page.getByTestId('profile-recommendations')).toContainText('Puxa o ritmo');
  await page.getByTestId('recommend').click();
  await page.getByTestId('recommend-remove').click();
  await expect(page.getByText('Recomendação apagada')).toBeVisible();
  await expect(page.getByTestId('profile-recommendations')).not.toContainText('Puxa o ritmo');
});

test('a part kept for connections opens after connecting', async ({ page }) => {
  await page.goto('/profile/u_lucas');
  await page.getByTestId('chip-records').click();
  await expect(page.getByTestId('profile-hidden')).toContainText('Só para conexões');
  await page.getByTestId('profile-accept').click();
  await expect(page.getByText('Conexão aceita')).toBeVisible();
  await expect(page.getByTestId('profile-records')).toBeVisible();
});

test('the card becomes a real picture', async ({ page }) => {
  await page.goto('/profile/card');
  await expect(page.getByTestId('athlete-card')).toContainText('Prata');
  const saving = page.waitForEvent('download');
  await page.getByTestId('card-save').click();
  const file = await saving;
  expect(file.suggestedFilename()).toBe('zella-cartao.png');
  const bytes = readFileSync(await file.path());
  expect(bytes.subarray(1, 4).toString()).toBe('PNG');
  expect(bytes.length).toBeGreaterThan(50_000);
  await expect(page.getByText('Imagem salva')).toBeVisible();
});

test('the card waits for the photos of a slow connection', async ({ page }) => {
  await page.route(/\/photos\/.*\.jpg/, async (route) => {
    await new Promise((done) => setTimeout(done, 1500));
    await route.continue();
  });
  await page.goto('/profile/card');
  const saving = page.waitForEvent('download');
  await page.getByTestId('card-save').click();
  // Without the photo behind it the picture has less than a third of this.
  expect(readFileSync(await (await saving).path()).length).toBeGreaterThan(1_000_000);
});

test('insights change with the period and open from the Pulse', async ({ page }) => {
  await page.goto('/home');
  await page.getByTestId('segment-pulse').click();
  await page.getByTestId('pulse-week').click();
  await expect(page.getByTestId('insights-week')).toBeVisible();
  await expect(page.getByTestId('insight-chart').getByTestId(/^bar-/)).toHaveCount(7);
  await page.getByTestId('segment-year').click();
  await expect(page.getByTestId('insights-year')).toBeVisible();
  await expect(page.getByTestId('insight-steps')).toContainText('1,5 mi');
  await expect(page.getByTestId('insight-chart').getByTestId(/^bar-/)).toHaveCount(12);
  await page.getByTestId('bar-3').click();
  await expect(page.getByTestId('bar-3')).toHaveAttribute('aria-pressed', 'true');
  const saving = page.waitForEvent('download');
  await page.getByTestId('year-share').click();
  expect((await saving).suggestedFilename()).toBe('zella-meu-ano.png');
});

test('XP is grouped by month', async ({ page }) => {
  await page.goto('/xp');
  await expect(page.getByTestId('xp-level')).toContainText('Faltam 220 XP para Ouro');
  expect(await page.getByTestId('xp-month').count()).toBeGreaterThan(1);
});

test('subscribing opens the whole app, and cancelling closes it again', async ({ page }) => {
  await page.goto('/pro');
  await page.getByTestId('cycle-monthly').click();
  await page.getByTestId('pro-trial').click();
  await expect(page.getByTestId('sheet')).toContainText('nada será cobrado');
  await expect(page.getByTestId('sheet')).toContainText('R$ 29,90 por mês');
  await page.getByTestId('pro-confirm').click();
  await expect(page.getByTestId('pro-active')).toContainText('Você é Pro');
  for (const path of ['/home', '/plan', '/insights', '/coach']) {
    await page.goto(path);
    await expect(page.getByTestId(`screen-${path.slice(1)}`)).toBeVisible();
    if (path === '/insights') await expect(page.getByTestId('insight-evolution')).toBeVisible();
    if (path === '/coach') await expect(page.getByTestId('coach-input')).toBeVisible();
    if (path === '/plan') await expect(page.getByTestId('plan-adjustment')).toBeVisible();
    if (path === '/home') await expect(page.getByTestId('day-numbers')).toBeVisible();
    await expect(page.getByTestId('pro-gate')).toHaveCount(0);
  }
  await page.goto('/pro');
  await page.getByTestId('pro-cancel').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('pro-trial')).toBeVisible();
  await page.goto('/insights');
  await expect(page.getByTestId('pro-gate')).toHaveCount(2);
});

test('paywall 1: a race as the goal, only once', async ({ page }) => {
  // The demo already trains for this one, so nothing is offered.
  await page.goto('/event/e_desafio_hibrido_rio');
  await expect(page.getByTestId('event-goal')).toContainText('É a sua prova-objetivo');
  await page.goto('/event/e_meia_orla');
  await page.getByTestId('event-set-goal').click();
  await expect(page.getByText('Prova-objetivo definida')).toBeVisible();
  await expect(reason(page)).toContainText('Sua prova está marcada');
  await back(page, 'pro');
  await expect(page.getByTestId('event-goal')).toContainText('É a sua prova-objetivo');
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('screen-pro')).toHaveCount(0);
});

test('paywall 2: the first recovery of a new watch', async ({ page }) => {
  await page.goto('/devices');
  await expect(page.getByTestId('device-whoop')).toContainText('Sincronizado há 18 min');
  await page.getByTestId('disconnect-whoop').click();
  await expect(page.getByTestId('devices-recovery')).toHaveCount(0);
  await page.getByTestId('connect-garmin').click();
  await expect(page.getByTestId('device-garmin')).toContainText('Importando os últimos 90 dias');
  await expect(page.getByTestId('devices-recovery')).toBeVisible();
  await expect(reason(page)).toContainText('conhece sua recuperação');
  await back(page, 'pro');
  await expect(page.getByTestId('device-garmin')).toContainText('Sincronizado');
  await page.waitForTimeout(2500);
  await expect(page.getByTestId('screen-pro')).toHaveCount(0);
});

test('paywall 3: a challenge done, after the celebration', async ({ page }) => {
  await page.goto('/challenge/ch_100km_outubro');
  await page.getByTestId('challenge-register').click();
  await page.getByTestId('chip-run').click();
  await page.getByTestId('time-h').fill('2');
  await page.getByTestId('field-distance').fill('23');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('challenge-success')).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(page.getByTestId('screen-pro')).toHaveCount(0);
  await page.getByTestId('challenge-back').click();
  await expect(reason(page)).toContainText('Desafio concluído');
});

test('paywall 4: something only Pro has says why it is locked', async ({ page }) => {
  await page.goto('/insights');
  await page.getByTestId('insight-compare_athletes').getByTestId('pro-gate').click();
  await expect(reason(page)).toContainText('comparação com atletas');
  await back(page, 'pro');
  await page.getByTestId('insight-advanced_insights').getByTestId('pro-gate').click();
  await expect(reason(page)).toContainText('tendências do seu corpo');
});
