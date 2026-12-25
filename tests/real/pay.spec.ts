import { expect, test } from '@playwright/test';

import { bank, value } from './bank';
import { listenForErrors, newPerson, sql } from './world';

/* The same money, through the screens, with the payment page of the pretend Stripe. */

test.beforeAll(() => {
  sql(`update app.settings set value = 'true' where key in ('pro_open', 'paid_events')`);
});
test.afterAll(() => {
  sql(`update app.settings set value = 'false' where key in ('pro_open', 'paid_events')`);
});

test('subscribes to Pro, sees until when, and cancels', async ({ page }) => {
  const errors = listenForErrors(page);
  const email = await newPerson(page, 'Ana Souza');
  await page.goto('/pro');
  await expect(page.getByText('R$ 299,00 por ano', { exact: false })).toBeVisible();
  await page.getByTestId('cycle-monthly').click();
  // Looks around without paying, and nothing changes.
  await page.getByTestId('pro-trial').click();
  await page.getByRole('link', { name: 'voltar' }).click();
  await expect(page.getByTestId('pro-trial')).toBeVisible();
  await page.getByTestId('pro-restore').click();
  await expect(page.getByText('Não achamos uma assinatura ativa na sua conta.')).toBeVisible();
  await page.getByTestId('cycle-monthly').click();

  await page.getByTestId('pro-trial').click();
  await page.getByRole('button', { name: 'card' }).click();
  await expect(page.getByTestId('pro-active')).toBeVisible();
  await expect(page.getByTestId('pro-subscription')).toContainText('Grátis até');
  await page.getByTestId('pro-manage').click();
  await expect(page.getByTestId('pro-subscription')).toContainText('e não renova');
  expect(
    value(
      `select plan || ' ' || cancel_at_period_end from public.entitlements e join auth.users u on u.id = e.user_id where u.email = '${email}'`,
    ),
  ).toBe('monthly true');
  expect(errors).toEqual([]);
});

test('organizes a paid event, somebody pays with Pix, gives up, and gets it back', async ({
  browser,
}) => {
  const [olga, ana] = await Promise.all([browser.newPage(), browser.newPage()]);
  const errors = [listenForErrors(olga), listenForErrors(ana)];
  await newPerson(olga, 'Olga Lima');
  await olga.goto('/community/new');
  await olga.getByTestId('community-title').fill('Clube da Olga');
  await olga.getByTestId('community-description').fill('Corridas na orla.');
  await olga.getByTestId('publish').click();
  await expect(olga.getByTestId('screen-community')).toBeVisible();

  // Charging asks for the registration at Stripe first.
  await olga.goto('/event/new');
  await olga.getByTestId('event-sell').click();
  await expect(olga.getByText('O ZELLA fica com 10%', { exact: false })).toBeVisible();
  await olga.getByTestId('sell-go').click();
  await expect(olga.getByTestId('sell-state')).toContainText('análise');
  await olga.getByTestId('sell-go').click();
  await expect(olga.getByTestId('sell-state')).toContainText('Tudo certo');
  await olga.getByTestId('sell-create').click();

  const day = new Date(Date.now() + 6 * 86_400_000);
  const two = (n: number) => String(n).padStart(2, '0');
  await olga.getByTestId('event-title').fill('Prova da Olga');
  await olga
    .getByTestId('event-date')
    .fill(`${two(day.getDate())}${two(day.getMonth() + 1)}${day.getFullYear()}`);
  await olga.getByTestId('event-time').fill('0700');
  await olga.getByTestId('event-venue').fill('Posto 9');
  await olga.getByTestId('event-description').fill('Cinco quilômetros.');
  await olga.getByTestId('event-price-input').fill('5');
  await olga.getByTestId('publish').click();
  await expect(olga.getByText('O preço mínimo é R$ 10.')).toBeVisible();
  await olga.getByTestId('event-price-input').fill('60');
  await olga.getByTestId('publish').click();
  await expect(olga.getByTestId('screen-event')).toBeVisible();
  await expect(olga).toHaveURL(/\/event\/[0-9a-f-]{36}/);
  const path = new URL(olga.url()).pathname;

  await newPerson(ana, 'Ana Souza');
  await ana.goto(path);
  await ana.getByTestId('event-register').click();
  await expect(ana.getByTestId('refund-rule')).toContainText('48 horas');
  await ana.getByTestId('register-confirm').click();
  await ana.getByRole('button', { name: 'pix' }).click();
  await expect(ana.getByTestId('event-order')).toContainText('em processamento');
  await expect(ana.getByTestId('event-state')).toHaveText('Aguarde');
  const session = value(
    `select stripe_session_id from public.event_orders where event_id = '${path.split('/')[2]}'`,
  );
  await bank('pix', { session, ok: true });
  // The screen finds out by itself.
  await expect(ana.getByTestId('event-state')).toHaveText('Inscrição feita', { timeout: 15_000 });

  await ana.getByTestId('event-refund').click();
  await ana.getByTestId('confirm').click();
  await expect(ana.getByTestId('event-order')).toContainText('devolvido', { timeout: 15_000 });
  await expect(ana.getByTestId('event-register')).toBeVisible();
  expect(errors).toEqual([[], []]);
});
