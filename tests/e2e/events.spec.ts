import { expect, test } from './fixtures';

const PAID = 'e_meia_orla';
const TODAY = 'e_simulado_box_barra';

test('"Eu vou" reaches the agenda and the profile, then registration, and survives a reload', async ({
  page,
}) => {
  await page.goto('/events');
  await page.getByTestId(`featured-${PAID}`).click();
  await expect(page.getByTestId('event-name')).toBeVisible();
  await page.getByTestId('event-go').click();
  await expect(page.getByTestId('toast')).toContainText('Presença confirmada');

  await page.getByTestId('event-register').click();
  await expect(page.getByText('Você será levado ao site do organizador.')).toBeVisible();
  await page.getByTestId('register-confirm').click();
  await expect(page.getByTestId('event-state')).toHaveText('Inscrição feita');
  await page.reload();
  await expect(page.getByTestId('event-state')).toHaveText('Inscrição feita');

  await page.goto('/agenda');
  await expect(page.getByTestId(`agenda-${PAID}`)).toContainText('Inscrição feita');
  await page.goto('/profile/me?tab=resume');
  await expect(page.getByTestId('next-events').getByTestId(`event-${PAID}`)).toBeVisible();

  await page.goto(`/event/${PAID}`);
  await page.getByTestId('event-cancel').click();
  await page.getByRole('button', { name: 'Não vou mais' }).last().click();
  await expect(page.getByTestId('event-go')).toBeVisible();
  await page.goto('/agenda');
  await expect(page.getByTestId('agenda-title')).toBeVisible();
  await expect(page.getByTestId(`agenda-${PAID}`)).toHaveCount(0);
});

test("check-in at today's event: success, points and a post", async ({ page }) => {
  await page.goto('/dev/data');
  const ranking = await page.getByTestId('data-ranking').innerText();
  await page.goto(`/event/${TODAY}`);
  await page.getByTestId('event-checkin').click();
  await page.getByTestId('checkin-confirm').click();
  await expect(page.getByTestId('checkin-success')).toContainText(/\+\d+ pontos para/);
  await page.getByTestId('checkin-share').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('toast')).toHaveText('Check-in publicado');
  await expect(page.getByTestId(/^post-/).first()).toContainText('check-in');

  await page.goto(`/event/${TODAY}`);
  await expect(page.getByTestId('event-state')).toHaveText('Check-in feito');
  await page.goto('/dev/data');
  await expect(page.getByTestId('data-ranking')).not.toHaveText(ranking);
});

test('check-in is closed before the day', async ({ page }) => {
  await page.goto(`/event/${PAID}/checkin`);
  await expect(page.getByText('Ainda não é o dia')).toBeVisible();
});

test('filters: city, day, sport and the sheet', async ({ page }) => {
  await page.goto('/events');
  const rows = page.getByTestId(/^event-e_/);
  await expect(rows.first()).toBeVisible();
  const all = await rows.count();

  await page.getByTestId('date-0').click();
  await expect(rows).toHaveCount(1);
  await page.getByTestId('date-0').click();
  await expect(rows).toHaveCount(all);

  await page.getByTestId('chip-run').click();
  await expect.poll(() => rows.count()).toBeLessThan(all);
  await page.getByTestId('chip-all').click();

  await page.getByTestId('events-filters').click();
  await page.getByTestId('price-free').click();
  await page.getByTestId('filter-apply').click();
  await expect.poll(() => rows.count()).toBeLessThan(all);
  for (const text of await rows.allInnerTexts()) expect(text).toContain('Gratuito');

  await page.getByText('SP', { exact: true }).click();
  await expect(page.getByTestId('event-e_treinao_pinheiros')).toBeVisible();
});

test('who goes, and a saved event in the agenda', async ({ page }) => {
  await page.goto(`/event/${PAID}`);
  await page.getByTestId('event-save').click();
  await expect(page.getByRole('button', { name: 'Remover dos salvos' })).toBeVisible();
  await page.getByTestId('event-people').click();
  await page
    .getByTestId(/^person-/)
    .first()
    .click();
  await expect(page.getByTestId('screen-profile')).toBeVisible();
  await page.goto('/agenda');
  await expect(page.getByTestId(`agenda-${PAID}`)).toContainText('Salvo');
  await page.getByTestId('agenda-day').first().click();
  await expect(page.getByTestId('agenda-all')).toBeVisible();
});

test('a founder creates an event', async ({ page }) => {
  await page.goto('/event/new');
  await page.getByTestId('publish').click();
  await expect(page.getByText('Dê um nome ao evento.')).toBeVisible();
  const day = new Date(Date.now() + 4 * 86_400_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  await page.getByTestId('event-title').fill('Treinão da fase 6');
  await page
    .getByTestId('event-date')
    .fill(`${pad(day.getDate())}${pad(day.getMonth() + 1)}${day.getFullYear()}`);
  await page.getByTestId('event-time').fill('0630');
  await page.getByTestId('event-venue').fill('Posto 4');
  await page.getByTestId('event-description').fill('Ritmo leve e café depois.');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('event-name')).toHaveText('Treinão da fase 6');
  await expect(page.getByTestId('event-state')).toHaveText('Confirmado');
  await page.goto('/events');
  await expect(page.getByTestId('section-week')).toContainText('Treinão da fase 6');
});
