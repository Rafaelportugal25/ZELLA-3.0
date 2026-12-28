import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

test.use({ signedIn: false });

const next = (page: Page) => page.getByTestId('step-next');

async function signUp(page: Page, name = 'Nina Prado', email = 'nina@example.com') {
  await page.goto('/signup');
  await page.getByTestId('signup-name').fill(name);
  await page.getByTestId('signup-email').fill(email);
  await page.getByTestId('birth-date').fill('10041996');
  await page.getByTestId('signup-password').fill('segredo-forte-8');
  await page.getByTestId('signup-terms').click();
  await page.getByTestId('signup-submit').click();
}

/** Answers steps 1 to 3. */
async function answerProfile(page: Page) {
  await expect(page.getByTestId('step-1')).toBeVisible();
  await expect(next(page)).toBeDisabled();
  await page.getByTestId('sport-hyrox').click();
  await page.getByTestId('sport-run').click();
  await next(page).click();

  await expect(page.getByTestId('step-2')).toBeVisible();
  await page.getByTestId('level-intermediate').click();
  await next(page).filter({ visible: true }).click();

  await expect(page.getByTestId('step-3')).toBeVisible();
  await page.getByTestId('city-rj').click();
  await page.getByTestId('neighborhood-search').fill('ipan');
  await page.getByRole('button', { name: 'Ipanema' }).click();
  await expect(next(page).filter({ visible: true })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Terça' }).click();
  await page.getByRole('checkbox', { name: 'Quinta' }).click();
  await expect(next(page).filter({ visible: true })).toBeDisabled();
  await page.getByTestId('period-custom').click();
  await page.getByTestId('schedule-from').fill('1400');
  await page.getByTestId('schedule-to').fill('1300');
  await expect(page.getByText('Use horas como 14:00')).toBeVisible();
  await expect(next(page).filter({ visible: true })).toBeDisabled();
  await page.getByTestId('schedule-to').fill('1600');
  await page.getByTestId('schedule-add').click();
  await expect(page.getByTestId('schedule-line')).toHaveText(/Ter e Qui14:00 às 16:00/);
  await page.getByRole('checkbox', { name: 'Sexta' }).click();
  await page.getByTestId('period-afternoon').click();
  await next(page).filter({ visible: true }).click();
  await expect(page.getByTestId('step-4')).toBeVisible();
}

test('the brand is drawn on the first screen', async ({ page }) => {
  await page.goto('/welcome');
  const drawing = page.getByTestId('wordmark').locator('svg');
  await expect(drawing).toBeVisible();
  expect((await drawing.boundingBox())?.width).toBeGreaterThan(70);
});

test('demo in one tap, and it survives a reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('screen-welcome')).toBeVisible();
  await page.getByTestId('welcome-demo').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/dev/data');
  await expect(page.getByTestId('data-connections')).toHaveText('214');
});

test('nothing inside the app opens without an account', async ({ page }) => {
  for (const path of ['/home', '/event/e_desafio_hibrido_rio', '/settings', '/onboarding/3']) {
    await page.goto(path);
    await expect(page.getByTestId('screen-welcome')).toBeVisible();
  }
});

test('from zero to home: signup, six steps and the result in the profile', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('welcome-signup').click();
  await expect(page.getByTestId('screen-signup')).toBeVisible();
  await signUp(page);
  await answerProfile(page);

  await page.getByTestId('goal-race').click();
  await expect(next(page).filter({ visible: true })).toBeDisabled();
  await page.getByTestId('race-e_desafio_hibrido_rio').click();
  await next(page).filter({ visible: true }).click();

  await expect(page.getByTestId('step-5')).toBeVisible();
  await page.getByTestId('connect-garmin').click();
  await expect(page.getByTestId('device-garmin')).toContainText('Importando');
  await expect(page.getByTestId('device-garmin')).toContainText('Desconectar');
  await next(page).filter({ visible: true }).click();

  await expect(page.getByTestId('step-6')).toBeVisible();
  const toggles = page.locator('[data-testid^="toggle-"]');
  await expect(toggles).toHaveCount(9);
  await toggles.first().click();
  await expect(toggles.first()).toHaveText('Seguindo');
  await toggles.last().click();
  await expect(toggles.last()).toHaveText('Participando');
  await next(page).filter({ visible: true }).click();
  await expect(page.getByTestId('celebration')).toContainText('Tudo pronto, Nina!');
  await expect(page.getByTestId('screen-home')).toBeVisible();

  await page.goto('/dev/data');
  await expect(page.getByTestId('data-user')).toHaveText('Hyrox · Ipanema');
  await expect(page.getByTestId('data-devices')).toHaveText('garmin');
  await expect(page.getByTestId('data-communities')).toContainText('1 (');
  await expect(page.getByTestId('data-connections')).toHaveText('0');
});

test('an interrupted onboarding resumes with its answers', async ({ page }) => {
  await signUp(page);
  await answerProfile(page);
  await page.goto('/');
  await expect(page.getByTestId('step-4')).toBeVisible();
  await page.goto('/home');
  await expect(page.getByTestId('step-4')).toBeVisible();
  await page.goto('/onboarding/3');
  await expect(page.getByTestId('city-rj')).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('header-back').click();
  await expect(page.getByTestId('level-intermediate')).toHaveAttribute('aria-checked', 'true');
});

test('optional steps can be skipped, and a race accepts a typed date', async ({ page }) => {
  await signUp(page);
  await answerProfile(page);
  await page.getByTestId('goal-race').click();
  await page.getByTestId('race-date').fill('01012020');
  await expect(page.getByText('Use uma data futura')).toBeVisible();
  await expect(next(page).filter({ visible: true })).toBeDisabled();
  const year = new Date().getFullYear() + 1;
  await page.getByTestId('race-date').fill(`2006${year}`);
  await expect(page.getByTestId('race-date')).toHaveValue(`20/06/${year}`);
  await expect(next(page).filter({ visible: true })).toBeEnabled();
  await page.getByTestId('step-skip').filter({ visible: true }).click();
  await expect(page.getByTestId('step-5')).toBeVisible();
  await page.getByTestId('step-skip').filter({ visible: true }).click();
  await expect(page.getByTestId('step-6')).toBeVisible();
});

test('forms explain what is wrong, in line', async ({ page }) => {
  await page.goto('/signup');
  await page.getByTestId('signup-submit').click();
  for (const text of [
    'Escreva seu nome.',
    'Confira o e-mail.',
    'pelo menos 12',
    'Aceite os termos',
  ]) {
    await expect(page.getByText(text)).toBeVisible();
  }
  await page.getByTestId('signup-email').fill('nina@example.com');
  await expect(page.getByText('Confira o e-mail.')).toHaveCount(0);
  await page.getByTestId('read-terms').click();
  await expect(page.getByTestId('sheet')).toContainText('Termos de uso');
  await page.keyboard.press('Escape');

  await page.goto('/login');
  const password = page.getByTestId('login-password');
  await page.getByTestId('login-submit').click();
  await expect(page.getByText('Escreva sua senha.')).toBeVisible();
  await password.fill('123');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Mostrar senha' }).click();
  await expect(password).not.toHaveAttribute('type', 'password');
});

test('login without an account opens the demo; Apple does the same', async ({ page }) => {
  await page.goto('/login');
  await page.getByTestId('login-email').fill('alguem@example.com');
  await page.getByTestId('login-password').fill('segredo');
  await page.getByTestId('login-password').press('Enter');
  await expect(page.getByTestId('toast')).toContainText('conta de demonstração');
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.getByTestId('home-profile').click();
  await page.getByTestId('profile-settings').click();
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('screen-welcome')).toBeVisible();
  await page.getByTestId('welcome-login').click();
  await page.getByTestId('auth-apple').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

test('signing out keeps the account; the demo asks before erasing it', async ({ page }) => {
  await signUp(page);
  await answerProfile(page);
  for (const step of [5, 6]) {
    await page.getByTestId('step-skip').filter({ visible: true }).click();
    await expect(page.getByTestId(`step-${step}`)).toBeVisible();
  }
  await next(page).filter({ visible: true }).click();
  await page.getByTestId('home-profile').click();
  await page.getByTestId('profile-settings').click();
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('screen-welcome')).toBeVisible();

  await page.getByTestId('welcome-demo').click();
  await expect(page.getByTestId('sheet')).toContainText('nina@example.com');
  await page.getByRole('button', { name: 'Manter minha conta' }).click();
  await expect(page.getByTestId('sheet')).toHaveCount(0);

  await page.getByTestId('welcome-login').click();
  await page.getByTestId('login-email').fill('outra@example.com');
  await page.getByTestId('login-password').fill('segredo');
  await page.getByTestId('login-submit').click();
  await expect(page.getByText('Não achamos uma conta')).toBeVisible();
  await page.getByTestId('login-email').fill('Nina@example.com ');
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/dev/data');
  await expect(page.getByTestId('data-user')).toHaveText('Hyrox · Ipanema');

  await page.goto('/welcome');
  await page.getByTestId('welcome-demo').click();
  await page.getByTestId('replace-confirm').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/dev/data');
  await expect(page.getByTestId('data-connections')).toHaveText('214');
});
