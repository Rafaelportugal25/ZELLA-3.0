import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const CLUB = 'c_rio_hibrido';
const tab = (page: Page, id: string) =>
  page.getByTestId('screen-community').getByTestId(`chip-${id}`).click();

test('entering and leaving survive a reload', async ({ page }) => {
  await page.goto('/communities');
  await expect(page.getByTestId(`mine-${CLUB}`)).toBeVisible();
  await page.getByTestId('segment-discover').click();
  // The second tap of a double tap does not ask to leave.
  await page.getByTestId('join-c_orla_runners').dblclick({ delay: 60 });
  await expect(page.getByTestId('confirm')).toHaveCount(0);
  await expect(page.getByTestId('toast')).toHaveText('Você entrou em Orla Runners');
  await page.reload();
  await expect(page.getByTestId('mine-c_orla_runners')).toBeVisible();

  await page.getByTestId('mine-c_orla_runners').click();
  await page.getByTestId('screen-community').getByTestId('join-c_orla_runners').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('toast')).toHaveText('Você saiu da comunidade');
  await page.goto('/communities');
  await expect(page.getByTestId(`mine-${CLUB}`)).toBeVisible();
  await expect(page.getByTestId('mine-c_orla_runners')).toHaveCount(0);
});

test('discover by city and sport; a private one takes a request', async ({ page }) => {
  await page.goto('/communities?tab=discover');
  await page.getByTestId('chip-swim').click();
  await expect(page.getByTestId('community-c_mar_aberto')).toBeVisible();
  await expect(page.getByTestId('community-c_orla_runners')).toHaveCount(0);
  await page.getByTestId('segment-sp').click();
  await page.getByTestId('open-c_society_quinta').click();
  await expect(page.getByTestId('community-locked')).toBeVisible();
  const join = page.getByTestId('screen-community').getByTestId('join-c_society_quinta');
  await join.click();
  await expect(join).toHaveText('Pedido enviado');
  await page.reload();
  await expect(join).toHaveText('Pedido enviado');
});

test('the ranking explains itself and changes with a workout', async ({ page }) => {
  await page.goto('/communities?tab=ranking');
  await expect(page.getByTestId('my-place')).toContainText('2º');
  await page.getByTestId('how-points').click();
  await expect(page.getByText('por check-in em evento.')).toBeVisible();
  await page.getByRole('button', { name: 'Entendi' }).click();
  const row = page.getByTestId(`rank-${CLUB}`);
  const before = await row.innerText();

  await page.goto('/activity/new');
  await page.getByTestId('time-h').fill('3');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/communities?tab=ranking');
  await expect(row).toBeVisible();
  expect(await row.innerText()).not.toBe(before);
});

test('every part of a community opens', async ({ page }) => {
  await page.goto(`/community/${CLUB}`);
  await expect(page.getByTestId(/^post-/).first()).toBeVisible();
  await tab(page, 'events');
  await expect(page.getByTestId(/^event-e_/).first()).toBeVisible();
  await tab(page, 'challenges');
  await expect(page.getByTestId('challenge-ch_100km_outubro')).toContainText('78%');
  await tab(page, 'ranking');
  await expect(page.getByTestId('leader-u_gabriel')).toContainText('Você');
  await tab(page, 'about');
  await expect(page.getByText('Regras')).toBeVisible();
  await tab(page, 'members');
  await expect(page.getByTestId('person-u_gabriel')).toBeVisible();
  await page.getByTestId('community-chat').click();
  await expect(page.getByTestId('screen-thread')).toBeVisible();
});

test('creates a community, edits it and sends an invite', async ({ page }) => {
  await page.goto('/communities');
  await page.getByTestId('new-community').click();
  await page.getByTestId('publish').click();
  await expect(page.getByText('Dê um nome à comunidade.')).toBeVisible();
  await expect(page.getByTestId('toast')).toHaveText('Revise os campos marcados.');
  await page.getByTestId('community-title').fill('Corrida da Praça');
  await page.getByTestId('kind-group').click();
  await page.getByTestId('cover-2').click();
  await page.getByTestId('community-description').fill('Toda terça, às 6h.');
  await page.getByRole('button', { name: 'Ninguém fica para trás.' }).click();
  await page.getByTestId('publish').click();
  await expect(page.getByText('Comunidade criada. Você é o Founder.')).toBeVisible();
  await expect(page.getByTestId('community-name')).toHaveText('Corrida da Praça');

  await page.getByTestId('founder-edit').click();
  await expect(page.getByTestId('cover-0')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('community-title').fill('Praça Run');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('community-name')).toHaveText('Praça Run');
  await page.reload();
  await expect(page.getByTestId('community-name')).toHaveText('Praça Run');

  await page.getByTestId('founder-invite').click();
  await page.getByTestId('send-u_juliana').click();
  await expect(page.getByTestId('send-u_juliana')).toHaveText('Enviado');
  await page.goto('/messages/t_juliana');
  await page.getByTestId(/^card-c_/).click();
  await expect(page.getByTestId('community-name')).toHaveText('Praça Run');
});

test('the founder creates a challenge', async ({ page }) => {
  await page.goto(`/community/${CLUB}`);
  await page.getByTestId('founder-challenge').click();
  await page.getByTestId('challenge-title').fill('10 treinos juntos');
  await page.getByTestId('unit-workouts').click();
  await page.getByTestId('challenge-goal').fill('10');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('challenge-name')).toHaveText('10 treinos juntos');
  await page.reload();
  await expect(page.getByTestId('challenge-progress')).toContainText('10 treinos');
});

test('joining a challenge from outside, then leaving it', async ({ page }) => {
  await page.goto('/challenge/ch_subida');
  await page.getByTestId('challenge-join').click();
  await expect(page.getByTestId('challenge-progress')).toBeVisible();
  await page.getByTestId('challenge-leave').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('challenge-progress')).toHaveCount(0);
});

test('the last kilometres finish the challenge', async ({ page }) => {
  await page.goto('/challenge/ch_100km_outubro');
  await page.getByTestId('challenge-register').click();
  await page.getByTestId('chip-run').click();
  await page.getByTestId('time-h').fill('2');
  await page.getByTestId('field-distance').fill('23');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('challenge-success')).toContainText('+200 XP');
  await expect(page.getByTestId('challenge-pro')).toBeVisible();
  await page.getByTestId('challenge-publish').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId(/^post-/).first()).toContainText('Completei o desafio 100 km');

  // It can be published once.
  await page.goto('/challenge/ch_100km_outubro');
  await page.getByTestId('challenge-celebrate').click();
  await expect(page.getByTestId('challenge-back')).toBeVisible();
  await expect(page.getByTestId('challenge-publish')).toHaveCount(0);
});
