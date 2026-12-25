import { expect, test } from '@playwright/test';

import {
  fillSignUp,
  finishOnboarding,
  linkFor,
  listenForErrors,
  newEmail,
  newPerson,
  PASSWORD,
  signIn,
} from './world';

test('sign up, confirm by e-mail in another device, and use the app', async ({ page, browser }) => {
  const errors = listenForErrors(page);
  const email = newEmail('ana');
  await fillSignUp(page, 'Ana Lima', email);
  await expect(page.getByTestId('screen-confirm')).toBeVisible();
  // Before confirming, the password does not open anything.
  await signIn(page, email);
  await expect(page.getByTestId('screen-confirm')).toBeVisible();

  const other = await browser.newPage();
  await other.goto(await linkFor(page.request, email, 'signup'));
  await finishOnboarding(other);
  await other.reload();
  await expect(other.getByTestId('screen-home')).toBeVisible();
  await signIn(page, email);
  await expect(page.getByTestId('screen-home')).toBeVisible();
  expect(errors.filter((text) => !text.includes('400'))).toEqual([]);
  await other.close();
});

test('a link works once', async ({ page, browser }) => {
  const email = newEmail('rui');
  await fillSignUp(page, 'Rui Sales', email);
  await expect(page.getByTestId('screen-confirm')).toBeVisible();
  const link = await linkFor(page.request, email, 'signup');
  await page.goto(link);
  await expect(page.getByTestId('step-1')).toBeVisible();
  const other = await browser.newPage();
  await other.goto(link);
  await expect(other.getByTestId('link-login')).toBeVisible();
  await other.close();
});

test('people under 18 do not enter, not even with another date', async ({ page }) => {
  const year = new Date().getFullYear() - 17;
  const email = newEmail('teen');
  await fillSignUp(page, 'Pessoa Jovem', email, `0101${year}`);
  await expect(page.getByTestId('screen-underage')).toBeVisible();
  await page.goto('/signup');
  await expect(page.getByTestId('screen-underage')).toBeVisible();
});

test('forgot, change, and leave everywhere', async ({ page, browser }) => {
  const email = await newPerson(page, 'Bia Reis');
  const other = await browser.newPage();
  await signIn(other, email);
  await expect(other.getByTestId('screen-home')).toBeVisible();

  // Nobody learns whether an e-mail has an account.
  const visitor = await browser.newPage();
  for (const address of [newEmail('nobody'), email]) {
    await visitor.goto('/forgot');
    await visitor.getByTestId('forgot-email').fill(address);
    await visitor.getByTestId('forgot-submit').click();
    await expect(visitor.getByTestId('forgot-sent')).toBeVisible();
  }
  await visitor.goto(await linkFor(page.request, email, 'recovery'));
  await expect(visitor.getByTestId('screen-new-password')).toBeVisible();
  const second = 'outra-senha-forte-7';
  await visitor.getByTestId('password-next').fill(second);
  await visitor.getByTestId('password-repeat').fill(second);
  await visitor.getByTestId('password-submit').click();
  await expect(visitor.getByTestId('screen-home')).toBeVisible();

  const last = await browser.newPage();
  await signIn(last, email, PASSWORD);
  await expect(last.getByText('E-mail ou senha incorretos')).toBeVisible();
  await signIn(last, email, second);
  await expect(last.getByTestId('screen-home')).toBeVisible();

  await last.goto('/settings');
  await last.getByTestId('settings-sign-out-all').click();
  await last.getByTestId('confirm').click();
  await expect(last.getByTestId('screen-welcome')).toBeVisible();
  await Promise.all([page, other, visitor, last].slice(1).map((p) => p.close()));
});

test('erase the account: nothing of it stays', async ({ page }) => {
  const email = await newPerson(page, 'Caio Prado');
  await page.goto('/settings/delete');
  await page.getByTestId('delete-password').fill('senha-errada-1');
  await page.getByTestId('delete-confirm').click();
  await expect(page.getByTestId('screen-delete-account')).toBeVisible();
  await page.getByTestId('delete-password').fill(PASSWORD);
  await page.getByTestId('delete-confirm').click();
  await expect(page.getByTestId('screen-welcome')).toBeVisible({ timeout: 20_000 });
  await signIn(page, email);
  await expect(page.getByText('E-mail ou senha incorretos')).toBeVisible();
});
