import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const TODAY = 'Intervalado de estações';

/** Turns the subscription on, the way the demo does. */
async function goPro(page: Page) {
  await page.goto('/dev/data');
  await expect(page.getByTestId('data-plan')).toHaveText('Free');
  await page.getByTestId('data-pro').click();
  await expect(page.getByTestId('data-plan')).toHaveText('Pro');
}
const title = (page: Page) => page.getByTestId('plan-title');

test('coach: tired today, apply the new plan, keep it after a reload, then undo', async ({
  page,
}) => {
  await goPro(page);
  await page.goto('/plan');
  await expect(title(page)).toHaveText(TODAY);
  await page.getByTestId('plan-coach').click();
  await page.getByTestId('coach-suggestion-0').click();
  await expect(page.getByTestId('coach-thinking')).toContainText('pensando');
  await expect(page.getByTestId('coach-thinking')).toContainText('Calculando carga');
  const card = page.getByTestId('coach-change');
  await expect(card).toContainText('Nova versão do plano');
  await expect(card).toContainText('Mobilidade');
  await page.getByTestId('coach-apply').click();
  await expect(page.getByText('Plano atualizado')).toBeVisible();
  await page.getByTestId('coach-plan').click();
  // The plan is already behind the coach: reloading before the address changes would open the coach.
  await expect(page).toHaveURL(/\/plan$/);
  await expect(title(page)).toHaveText('Mobilidade');
  await page.reload();
  await expect(title(page)).toHaveText('Mobilidade');

  await page.goto('/coach');
  await page.getByTestId('coach-undo').click();
  await expect(page.getByText('Plano como estava antes')).toBeVisible();
  await expect(page.getByTestId('coach-apply')).toHaveText('Aplicar de novo');
  await page.goto('/plan');
  await expect(title(page)).toHaveText(TODAY);
});

test('Pro removes the gate of the plan and of the coach', async ({ page }) => {
  await page.goto('/plan');
  await expect(page.getByTestId('pro-gate')).toHaveCount(1);
  await expect(page.getByTestId('plan-adjustment')).toHaveCount(0);
  await page.getByTestId('plan-swap').click();
  await expect(page.getByTestId('coach-locked')).toBeVisible();
  await expect(page.getByTestId('coach-input')).toHaveCount(0);
  await page.getByTestId('screen-coach').getByTestId('pro-gate').click();
  await expect(page.getByTestId('screen-pro')).toBeVisible();
  await goPro(page);
  await page.goto('/plan');
  await expect(page.getByTestId('plan-adjustment')).toContainText('Treino mantido');
  await expect(page.getByTestId('pro-gate')).toHaveCount(0);
  await page.goto('/coach');
  await expect(page.getByTestId('coach-input')).toBeVisible();
});

test('today follows the recovery of the day', async ({ page }) => {
  await goPro(page);
  for (const [button, result, name, zone] of [
    ['data-recovery-52', 'Desceu uma zona', TODAY, 'Zona 3'],
    ['data-recovery-28', 'Trocado por um dia leve', 'Mobilidade', 'Zona 1'],
    ['data-recovery-reset', 'Treino mantido', TODAY, 'Zona 4'],
  ]) {
    await page.goto('/dev/data');
    await page.getByTestId(button).click();
    await page.goto('/plan');
    await expect(page.getByTestId('adjustment-result')).toHaveText(result);
    await expect(title(page)).toHaveText(name);
    await expect(page.getByTestId('plan-line')).toContainText(zone);
  }
});

test('the workout can be done, undone, locked and started', async ({ page }) => {
  await page.goto('/plan');
  await page.getByTestId('plan-lock').click();
  await expect(page.getByTestId('plan-locked')).toBeVisible();
  await expect(page.getByTestId('plan-swap')).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('plan-locked')).toBeVisible();
  await page.getByTestId('plan-lock').click();
  await expect(page.getByTestId('plan-locked')).toHaveCount(0);
  await page.getByTestId('plan-mark').click();
  await expect(page.getByTestId('plan-done')).toBeVisible();
  await page.getByTestId('plan-unmark').click();
  await page.getByTestId('plan-start').click();
  await expect(page.getByTestId('screen-activity-live')).toBeVisible();
});

test('week, month and recovery show the plan from other sides', async ({ page }) => {
  await page.goto('/plan');
  await page.getByTestId('segment-week').click();
  await expect(page.getByTestId('plan-load-summary')).toContainText('planejadas');
  await page.getByTestId('bar-0').click();
  await expect(page.getByTestId('bar-0')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('plan-day-6').click();
  await expect(title(page)).toBeVisible();
  await expect(page.getByTestId('week-6')).toHaveAttribute('aria-pressed', 'true');

  await page.getByTestId('segment-month').click();
  const month = page.getByTestId('plan-month-title');
  const now = await month.innerText();
  await page.getByTestId('month-previous').click();
  await expect(month).not.toHaveText(now);
  await expect(page.getByTestId('plan-month-summary')).toContainText('treinos feitos');
  await page.getByTestId('plan-month-day').nth(14).click();
  await expect(title(page)).toBeVisible();

  await page.getByTestId('segment-recovery').click();
  await expect(page.getByTestId('plan-trend-title')).toHaveText('Recuperação');
  await page.getByTestId('metric-hrv').click();
  await expect(page.getByTestId('plan-trend-title')).toHaveText('HRV');
  await page.getByTestId('segment-90').click();
  await expect(page.getByTestId('plan-advice')).toContainText('35 ml por kg');
  await page.getByTestId('plan-insights').click();
  await expect(page.getByTestId('screen-insights')).toBeVisible();
});

test('swap opens the coach with the message started; the plan leads to the race', async ({
  page,
}) => {
  await goPro(page);
  await page.goto('/plan');
  await page.getByTestId('plan-swap').click();
  const field = page.getByTestId('coach-input');
  await expect(field).toHaveValue('Troque o treino de hoje por ');
  await field.pressSequentially('bike');
  await page.getByTestId('coach-send').click();
  await expect(page.getByTestId('coach-change')).toContainText('Subidas em ritmo de prova');
  await page.getByTestId('coach-clear').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('coach-mine')).toHaveCount(0);
  await page.goto('/plan');
  await page.getByTestId('plan-goal').click();
  await expect(page.getByTestId('screen-event')).toBeVisible();
});

test('a new race from the coach changes the goal, and undo brings the old one back', async ({
  page,
}) => {
  await goPro(page);
  await page.goto('/coach');
  await page.getByTestId('coach-suggestion-4').click();
  await page.getByTestId('coach-apply').click();
  await page.getByTestId('coach-plan').click();
  await expect(page.getByTestId('plan-goal')).toContainText('Faltam 56 dias');
  await page.goto('/coach');
  await page.getByTestId('coach-undo').click();
  await expect(page.getByTestId('coach-apply')).toHaveText('Aplicar de novo');
  await page.goto('/plan');
  await expect(page.getByTestId('plan-goal')).toContainText('Desafio Híbrido Rio');
});
