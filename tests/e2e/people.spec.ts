import { expect, test } from './fixtures';

test('connecting and accepting survive a reload', async ({ page }) => {
  await page.goto('/home');
  await page.getByTestId('home-people').click();
  const partner = page.getByTestId('partner');
  await expect(partner).toContainText('Tem o seu ritmo nos 10 km');
  await partner.getByTestId('connect-u_marina').click();
  await expect(page.getByTestId('toast')).toHaveText('Pedido de conexão enviado');
  await page.reload();
  await expect(partner.getByTestId('connect-u_marina')).toHaveText('Pedido enviado');
  await partner.getByTestId('connect-u_marina').click();
  await expect(partner.getByTestId('connect-u_marina')).toHaveText('Conectar');

  await expect(page.getByTestId('segment-requests')).toHaveText('Pedidos (1)');
  await page.getByTestId('segment-requests').click();
  await page.getByTestId('accept-u_lucas').click();
  await expect(page.getByTestId('toast')).toHaveText('Conexão aceita');
  await expect(page.getByTestId('segment-requests')).toHaveText('Pedidos');
  await page.getByTestId('message-u_lucas').click();
  await expect(page.getByTestId('screen-thread')).toContainText('Diga oi para Lucas');

  await page.goto('/people?tab=network');
  await expect(page.getByTestId('network-count')).toHaveText('215 conexões');
  await page.getByTestId('network-search').fill('lucas');
  await expect(page.getByTestId('person-u_lucas')).toBeVisible();
  await expect(page.getByTestId(/^person-/)).toHaveCount(1);
});

test('declining empties the requests; ending a connection asks first', async ({ page }) => {
  await page.goto('/people?tab=requests');
  await page.getByTestId('decline-u_lucas').click();
  await expect(page.getByText('Nenhum pedido pendente')).toBeVisible();
  await page.getByTestId('segment-network').click();
  await page.getByTestId('disconnect-u_felipe').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('network-count')).toHaveText('213 conexões');
  await expect(page.getByTestId('person-u_felipe')).toHaveCount(0);
});

test('filters narrow the suggestions', async ({ page }) => {
  await page.goto('/people');
  const cards = page.getByTestId(/^person-/);
  await expect(cards.first()).toBeVisible();
  const all = await cards.count();
  await page.getByTestId('chip-run').click();
  await expect.poll(() => cards.count()).toBeLessThan(all);
  await page.getByTestId('people-filters').click();
  await page.getByTestId('level-beginner').click();
  await page.getByTestId('reach-neighborhood').click();
  await page.getByTestId('filter-apply').click();
  await expect(page.getByText('Ninguém assim por aqui')).toBeVisible();
  await page.getByTestId('screen-people').getByRole('button', { name: 'Limpar filtros' }).click();
  await expect(cards).toHaveCount(all);
});

test('the feed suggests people, and a profile leads to the conversation', async ({ page }) => {
  await page.goto('/home');
  await expect(page.getByTestId(/^post-/).first()).toBeVisible();
  await page.mouse.move(195, 400);
  const row = page.getByTestId('maybe-know');
  await expect(async () => {
    await page.mouse.wheel(0, 700);
    await expect(row).toBeVisible({ timeout: 400 });
  }).toPass();
  await row
    .getByTestId(/^connect-/)
    .first()
    .click();
  await expect(row.getByText('Pedido enviado').first()).toBeVisible();

  await page.goto('/profile/u_juliana');
  await page.getByTestId('profile-message').click();
  await expect(page).toHaveURL(/\/messages\/t_juliana$/);
});
