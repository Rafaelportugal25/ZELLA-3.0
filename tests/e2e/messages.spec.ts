import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const thread = (page: Page) => page.getByTestId('screen-thread');
const EVENT = 'e_desafio_hibrido_rio';

test('reading, writing and the answer that arrives', async ({ page }) => {
  await page.goto('/messages');
  const row = page.getByTestId('thread-t_juliana');
  await expect(page.getByTestId('unread-dot')).toHaveCount(3);
  await row.click();
  await expect(thread(page)).toContainText('Bora correr na orla?');
  await page.getByTestId('message-input').fill('Bora! Sábado cedo?');
  await page.getByTestId('message-send').click();
  await expect(page.getByTestId('message-input')).toHaveValue('');
  await expect(thread(page)).toContainText('Bora! Sábado cedo?');
  await expect(page.getByTestId('typing')).toBeVisible();
  await expect(page.getByTestId('message-status')).toContainText('Visto');
  await expect(thread(page)).toContainText('Te vejo lá');
  await expect(page.getByTestId('typing')).toHaveCount(0);

  // The last message is in sight, above the field.
  await expect(page.getByText('Bora! Te vejo lá 🙌').last()).toBeInViewport();
  await thread(page).getByTestId('header-back').click();
  await expect(row).toContainText('Te vejo lá');
  await expect(page.getByTestId('unread-dot')).toHaveCount(2);
  await page.reload();
  await expect(row).toContainText('Te vejo lá');
});

test('a workout and an event open from the conversation', async ({ page }) => {
  await page.goto('/messages/t_thiago');
  await page.getByTestId('attach').click();
  await page
    .getByTestId(/^attach-a_/)
    .first()
    .click();
  await expect(thread(page)).toContainText('Assim eu não te alcanço');
  await page
    .getByTestId(/^card-a_/)
    .last()
    .click();
  await expect(page.getByTestId('screen-activity')).toBeVisible();

  await page.goto('/messages/t_felipe');
  await page.getByTestId('attach').click();
  await page.getByTestId('segment-event').click();
  await page.getByTestId(`attach-${EVENT}`).click();
  await page.getByTestId(`card-${EVENT}`).click();
  await expect(page.getByTestId('screen-event')).toBeVisible();
});

test('an event goes to several people from its own screen', async ({ page }) => {
  await page.goto(`/event/${EVENT}`);
  await page.getByTestId('event-share').click();
  await page.getByTestId('send-u_juliana').click();
  await expect(page.getByTestId('send-u_juliana')).toHaveText('Enviado');
  await page.getByTestId('send-u_bruno').click();
  await expect(page.getByTestId('send-u_bruno')).toHaveText('Enviado');
  await page.goto('/messages');
  await expect(page.getByTestId('thread-t_with_u_bruno')).toContainText('Evento compartilhado');
});

test('the link of a post is copied from the same sheet', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/home');
  await page
    .getByTestId(/^share-p_/)
    .first()
    .click();
  await page.getByTestId('share-link').click();
  await expect(page.getByTestId('toast')).toHaveText('Link copiado');
});

test('reacting, in a group too', async ({ page }) => {
  await page.goto('/messages/t_rio_hibrido');
  const message = page.getByTestId('message-msg_t_rio_hibrido_1');
  await message.getByTestId('bubble-msg_t_rio_hibrido_1').click();
  await message.getByRole('button', { name: 'Reagir com 🔥' }).click();
  await expect(message.getByTestId('reaction')).toHaveText('🔥');
  await page.reload();
  await expect(message.getByTestId('reaction')).toHaveText('🔥');
  await page.getByTestId('thread-who').click();
  await expect(page.getByTestId('screen-community')).toBeVisible();
});

test('search, a new conversation and one that does not exist', async ({ page }) => {
  await page.goto('/messages');
  await page.getByTestId('inbox-search').fill('camila');
  await expect(page.getByTestId('thread-t_camila')).toBeVisible();
  await expect(page.getByTestId('thread-t_juliana')).toHaveCount(0);
  await page.getByTestId('new-message').click();
  await page.getByTestId('new-search').fill('leticia');
  await page.getByTestId('to-u_leticia').click();
  await expect(thread(page)).toContainText('Diga oi para Letícia');
  await page.goto('/messages/t_nada');
  await expect(page.getByText('Conversa não encontrada')).toBeVisible();
});
