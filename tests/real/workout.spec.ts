import { expect, test, type Page } from '@playwright/test';

import { newPerson, sql } from './world';

test.describe.configure({ timeout: 90_000 });

async function log(page: Page, title: string) {
  await page.goto('/activity/new');
  await page.getByTestId('chip-tennis').click();
  await page.getByTestId('time-m').fill('30');
  await page.getByTestId('workout-title').fill(title);
}

test('a workout: photos survive another sport, the hour is kept, and the XP is the real one', async ({
  page,
}) => {
  await newPerson(page, 'Davi Rocha');
  await page.goto('/activity/new');
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId(/^add-photo-/).click();
  await (await chooser).setFiles('assets/images/icon.png');
  await expect(page.getByTestId('photo-0')).toBeVisible({ timeout: 20_000 });
  await page.getByTestId('chip-tennis').click();
  await expect(page.getByTestId('photo-0')).toBeVisible();
  await page.getByTestId('time-m').fill('30');
  await page.getByTestId('field-steps').fill('3200');
  await page.getByTestId('field-calories').fill('250');
  await page.getByTestId('day-1').click();
  await page.getByTestId('workout-start').fill('0700');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast').last()).toContainText('+40 XP');

  // The same hour: the server says so and the form stays as it was.
  await log(page, 'Segundo');
  await page.getByTestId('day-1').click();
  await page.getByTestId('workout-start').fill('0715');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast').last()).toContainText(
    'Você já tem um treino nesse horário',
  );
  await expect(page.getByTestId('workout-title')).toHaveValue('Segundo');
  await page.getByTestId('workout-start').fill('0800');
  await page.waitForTimeout(400); // Two taps within 300 ms count as one.
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast').last()).toContainText('+40 XP');

  await log(page, 'Terceiro');
  await page.getByTestId('day-1').click();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast').last()).toContainText('Treino publicado');
  await expect(page.getByTestId('toast').last()).not.toContainText('XP');

  await page.goto('/profile/me');
  await expect(page.getByTestId('profile-stats')).toContainText('3Treinos3.200Passos1,5Hora');
});

test('the hours to train are free, can be changed, and only the person sees them', async ({
  page,
}) => {
  await newPerson(page, 'Eva Lima');
  await page.goto('/profile/edit');
  const lines = page.getByTestId('schedule-line');
  await expect(lines).toHaveText([/^Ter05:00 às 08:00/]);
  await page.getByTestId('schedule-add').click();
  await page.getByRole('checkbox', { name: 'Terça' }).click();
  await page.getByRole('checkbox', { name: 'Quinta' }).click();
  await page.getByTestId('period-custom').click();
  await page.getByTestId('schedule-from').fill('1400');
  await page.getByTestId('publish').click();
  await expect(page.getByText('Escolha os dias e o horário')).toBeVisible();
  await page.getByTestId('schedule-to').fill('1600');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('screen-profile')).toBeVisible();
  await page.goto('/profile/edit');
  await expect(lines).toHaveText([/^Ter05:00/, /^Ter e Qui14:00 às 16:00/]);
});

test('a place that the person passes by can be hidden, and nothing is said when the phone does not tell where', async ({
  page,
  context,
}) => {
  await newPerson(page, 'Lia Prado');
  await page.goto('/settings/privacy');
  await page.getByTestId('privacy-hide-here').click();
  await expect(page.getByTestId('toast').last()).toContainText('Não deu para saber onde você está');
  const circles = () =>
    sql(
      'select count(*) from public.route_zones where app.metres_between(lat, lng, -22.98, -43.22) <= 200',
      true,
    ).trim();
  const before = Number(circles());
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -22.98, longitude: -43.22, accuracy: 10 });
  await page.reload();
  await page.getByTestId('privacy-hide-here').scrollIntoViewIfNeeded();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/places.png` });
  await page.getByTestId('privacy-hide-here').click();
  await expect(page.getByTestId('toast').last()).toContainText('Pronto.');
  expect(Number(circles())).toBe(before + 1);
});
