import { expect, test } from '@playwright/test';

import {
  codeFor,
  emailChangeLink,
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

test('an open phone is not enough to change the password', async ({ page }) => {
  await newPerson(page, 'Gil Rocha');
  // The screen of the e-mail link only opens by the link.
  await page.goto('/new-password');
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/settings/password');
  const second = 'outra-senha-forte-7';
  await page.getByTestId('password-current').fill('senha-errada-1');
  await page.getByTestId('password-next').fill(second);
  await page.getByTestId('password-repeat').fill(second);
  await page.getByTestId('password-submit').click();
  await expect(page.getByText('A senha atual não é essa')).toBeVisible();
  await page.getByTestId('password-current').fill(PASSWORD);
  await page.getByTestId('password-submit').click();
  await expect(page.getByText('Senha trocada')).toBeVisible();
});

test('the address changes after the two links, wherever they open', async ({ page, browser }) => {
  const old = await newPerson(page, 'Nina Prado');
  const taken = await newPerson(await browser.newPage(), 'Ivo Prado');
  const next = newEmail('nova');
  await page.goto('/settings');
  await page.getByTestId('settings-email').click();
  const send = async (email: string, password: string) => {
    await page.getByTestId('email-next').fill(email);
    await page.getByTestId('email-password').fill(password);
    await page.getByTestId('email-submit').click();
  };
  await send(old, PASSWORD);
  await expect(page.getByText('Esse já é o e-mail da sua conta')).toBeVisible();
  await send(next, 'senha-errada-1');
  await expect(page.getByText('A senha não é essa')).toBeVisible();
  await send(taken, PASSWORD);
  await expect(page.getByText('Esse e-mail não pode ser usado')).toBeVisible();
  await send(next, PASSWORD);
  await expect(page.getByTestId('email-sent')).toBeVisible();

  // The first one in a device where nobody entered.
  const other = await browser.newPage();
  const first = await emailChangeLink(page.request, old);
  await other.goto(first);
  await expect(other.getByText('Falta um passo')).toBeVisible();
  await other.goto(first);
  await expect(other.getByText('Este link não vale mais')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByText(old)).toBeVisible();
  // The second one where the person is.
  await page.goto(await emailChangeLink(page.request, next));
  await expect(page.getByText('E-mail trocado')).toBeVisible();
  await page.getByTestId('link-home').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByText(next)).toBeVisible();

  await signIn(other, old);
  await expect(other.getByText('E-mail ou senha incorretos')).toBeVisible();
  await signIn(other, next);
  await expect(other.getByTestId('screen-home')).toBeVisible();
  await other.close();
});

test('an old link of the password leads to another one', async ({ page }) => {
  await page.goto('/auth/callback?flow=recovery&token_hash=invalid&type=recovery');
  await page.getByTestId('link-ask').click();
  await expect(page.getByTestId('screen-forgot')).toBeVisible();
});

test('a link of another account asks first, and the other tabs follow', async ({
  page,
  browser,
}) => {
  await newPerson(page, 'Ana Lima');
  const visitor = await browser.newPage();
  const email = newEmail('bia');
  await fillSignUp(visitor, 'Bia Reis', email);
  await expect(visitor.getByTestId('screen-confirm')).toBeVisible();
  const link = await linkFor(page.request, email, 'signup');

  const tab = await page.context().newPage();
  await tab.goto(link);
  await tab.getByTestId('link-stay').click();
  await expect(tab.getByTestId('screen-home')).toBeVisible();
  await tab.goto(link);
  await tab.getByTestId('link-switch').click();
  await finishOnboarding(tab);
  // The first tab was in the account of Ana. It left when Bia had not finished yet.
  await expect(page.getByTestId('step-1')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('screen-home')).toBeVisible();
  const whose = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('zella.session')!).state.accountEmail);
  expect(await whose()).toBe(email);
  await page.goto('/settings');
  await expect(page.getByText(email)).toBeVisible();
  await visitor.close();
});

test('opening without network keeps the person in', async ({ page }) => {
  await newPerson(page, 'Lia Melo');
  await page.evaluate(() => {
    // The access token is over, and there is no network to renew it.
    const key = Object.keys(localStorage).find((name) => name.startsWith('sb-'))!;
    const session = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...session, expires_at: 1, expires_in: 0 }));
  });
  await page.route('**/127.0.0.1:54321/**', (route) => route.abort());
  await page.reload();
  await page.waitForTimeout(4000);
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.unroute('**/127.0.0.1:54321/**');
  await page.reload();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('home-story-me').or(page.getByTestId('screen-home'))).toBeVisible();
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

test('one account does not spend the e-mails of everybody, nor guesses a password', async ({
  page,
}) => {
  const email = await newPerson(page, 'Rui Sá');
  const token = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.endsWith('-auth-token'))!;
    return (JSON.parse(localStorage.getItem(key)!) as { access_token: string }).access_token;
  });
  const headers = { authorization: `Bearer ${token}` };
  const api = 'http://127.0.0.1:54321';

  const guesses: number[] = [];
  for (let n = 0; n < 7; n++) {
    const data = { password: `errada-${n}` };
    guesses.push(
      (await page.request.post(`${api}/functions/v1/delete-account`, { headers, data })).status(),
    );
  }
  expect(guesses).toEqual([403, 403, 403, 403, 403, 429, 429]);

  // The server here waits one second between two e-mails.
  const changes: number[] = [];
  for (let n = 0; n < 5; n++) {
    const data = { email: newEmail('rui') };
    changes.push((await page.request.put(`${api}/auth/v1/user`, { headers, data })).status());
    await page.waitForTimeout(1100);
  }
  expect(changes).toEqual([200, 200, 200, 429, 429]);
  await signIn(page, email);
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

test('a second factor: the password alone opens nothing', async ({ page, browser }) => {
  const email = await newPerson(page, 'Nara Dias');
  await page.goto('/settings');
  await page.getByTestId('settings-factor').click();
  await page.getByTestId('factor-start').click();
  const secret = await page.getByTestId('factor-secret').innerText();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/factor-setup.png` });
  await page.getByTestId('factor-code').fill(codeFor(secret));
  await page.getByTestId('factor-confirm').click();
  await expect(page.getByTestId('screen-settings')).toBeVisible();

  // Somebody who found out the password.
  const thief = await browser.newPage();
  await signIn(thief, email);
  await expect(thief.getByTestId('screen-code')).toBeVisible();
  if (process.env.SHOTS) await thief.screenshot({ path: `${process.env.SHOTS}/factor-code.png` });
  for (const path of ['/home', '/settings/factor', '/messages', '/new-password']) {
    await thief.goto(path);
    await expect(thief.getByTestId('screen-code')).toBeVisible();
  }
  await thief.getByTestId('factor-code').fill('000000');
  await thief.getByTestId('factor-confirm').click();
  await expect(thief.getByText('Código errado ou vencido')).toBeVisible();
  // The same key, straight at the server.
  const answers = await thief.evaluate(async () => {
    const saved = Object.entries(localStorage).find(([key]) => /auth-token/.test(key))![1];
    const { access_token: token } = JSON.parse(saved) as { access_token: string };
    const base = 'http://127.0.0.1:54321';
    const send = (path: string, method = 'POST', body?: unknown) =>
      fetch(base + path, {
        method,
        headers: {
          apikey: token,
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      }).then((answer) => answer.text());
    return {
      profile: await send('/rest/v1/profiles?select=id', 'GET'),
      feed: await send('/rest/v1/rpc/feed', 'POST', { tab: 'forYou' }),
      copy: await send('/rest/v1/rpc/export_data', 'POST', { password: 'x' }),
      erase: await send('/functions/v1/delete-account', 'POST', { password: 'x' }),
      email: await send('/auth/v1/user', 'PUT', { email: 'ladrao@example.com' }),
      password: await send('/auth/v1/user', 'PUT', { password: 'outra-senha-77' }),
    };
  });
  for (const name of ['profile', 'feed', 'copy', 'erase'] as const) {
    expect(answers[name]).toContain('needs_code');
  }
  for (const name of ['email', 'password'] as const) expect(answers[name]).toContain('aal');

  await thief.getByTestId('factor-code').fill(codeFor(secret));
  await thief.getByTestId('factor-confirm').click();
  await expect(thief.getByTestId('screen-home')).toBeVisible();
  await thief.close();

  // The person changes the password, with the code, and turns the protection off.
  await page.goto('/settings/password');
  await page.getByTestId('password-current').fill(PASSWORD);
  await page.getByTestId('password-next').fill('outra-senha-77');
  await page.getByTestId('password-repeat').fill('outra-senha-77');
  await page.getByTestId('factor-code').fill(codeFor(secret));
  await page.getByTestId('password-submit').click();
  await expect(page.getByTestId('screen-settings')).toBeVisible();
  await page.goto('/settings/factor');
  await page.getByTestId('factor-code').fill(codeFor(secret));
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/factor-on.png` });
  await page.getByTestId('factor-confirm').click();
  await expect(page.getByTestId('screen-settings')).toBeVisible();
  const again = await browser.newPage();
  await signIn(again, email, 'outra-senha-77');
  await expect(again.getByTestId('screen-home')).toBeVisible();
  await again.close();
});

test('a recovery link asks for the second factor too', async ({ page, browser }) => {
  const email = await newPerson(page, 'Otto Melo');
  await page.goto('/settings/factor');
  await page.getByTestId('factor-start').click();
  const secret = await page.getByTestId('factor-secret').innerText();
  await page.getByTestId('factor-code').fill(codeFor(secret));
  await page.getByTestId('factor-confirm').click();
  await expect(page.getByTestId('screen-settings')).toBeVisible();
  const other = await browser.newPage();
  await other.goto('/forgot');
  await other.getByTestId('forgot-email').fill(email);
  await other.getByTestId('forgot-submit').click();
  await other.goto(await linkFor(page.request, email, 'recovery'));
  await expect(other.getByTestId('screen-code')).toBeVisible();
  await other.getByTestId('factor-code').fill(codeFor(secret));
  await other.getByTestId('factor-confirm').click();
  await other.getByTestId('password-next').fill('outra-senha-77');
  await other.getByTestId('password-repeat').fill('outra-senha-77');
  await other.getByTestId('password-submit').click();
  await expect(other.getByTestId('screen-home')).toBeVisible();
  await other.close();
});
