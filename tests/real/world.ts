import { execFileSync } from 'node:child_process';
import { createHmac } from 'node:crypto';

import { expect, type APIRequestContext, type Page } from '@playwright/test';

const MAIL = 'http://127.0.0.1:54324/api/v1';
export const PASSWORD = 'segredo-forte-81';

let serial = 0;
/** Nobody of an earlier run comes back. */
export const newEmail = (name: string) =>
  `${name}-${Date.now().toString(36)}${serial++}@example.com`;

/** The address inside the last e-mail that arrived for somebody. */
export async function linkFor(request: APIRequestContext, email: string, type: string) {
  let link = '';
  await expect
    .poll(
      async () => {
        const found = await (
          await request.get(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)
        ).json();
        for (const { ID } of found.messages as { ID: string }[]) {
          const { HTML } = await (await request.get(`${MAIL}/message/${ID}`)).json();
          const [, url] = /href="([^"]*token_hash=[^"]*)"/.exec(HTML as string) ?? [];
          if (url?.includes(`type=${type}`)) {
            link = url.replaceAll('&amp;', '&');
            return true;
          }
        }
        return false;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return link;
}

/** The link of a new address goes through the server, which sends the person back to the site. */
export async function emailChangeLink(request: APIRequestContext, email: string) {
  let link = '';
  await expect
    .poll(
      async () => {
        const found = await (
          await request.get(`${MAIL}/search?query=${encodeURIComponent(`to:${email}`)}`)
        ).json();
        for (const { ID } of found.messages as { ID: string }[]) {
          const { HTML } = await (await request.get(`${MAIL}/message/${ID}`)).json();
          const [, url] = /href="([^"]*type=email_change[^"]*)"/.exec(HTML as string) ?? [];
          if (url) link = url.replaceAll('&amp;', '&');
        }
        return link !== '';
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  return link;
}

export async function fillSignUp(page: Page, name: string, email: string, birth = '10041996') {
  await page.goto('/signup');
  await page.getByTestId('signup-name').fill(name);
  await page.getByTestId('signup-email').fill(email);
  await page.getByTestId('birth-date').fill(birth);
  await page.getByTestId('signup-password').fill(PASSWORD);
  await page.getByTestId('signup-terms').click();
  await page.getByTestId('signup-submit').click();
}

const step = (page: Page, id: string) => page.getByTestId(id).filter({ visible: true });

export async function finishOnboarding(page: Page) {
  await expect(page.getByTestId('step-1')).toBeVisible();
  await page.getByTestId('sport-run').click();
  await step(page, 'step-next').click();
  await page.getByTestId('level-intermediate').click();
  await step(page, 'step-next').click();
  await page.getByTestId('city-rj').click();
  await page.getByTestId('neighborhood-search').fill('ipan');
  await page.getByRole('button', { name: 'Ipanema' }).click();
  await page.getByRole('checkbox', { name: 'Terça' }).click();
  await page.getByTestId('period-dawn').click();
  await step(page, 'step-next').click();
  for (const n of [4, 5]) {
    await expect(page.getByTestId(`step-${n}`)).toBeVisible();
    await step(page, 'step-skip').click();
  }
  await expect(page.getByTestId('step-6')).toBeVisible();
  await step(page, 'step-next').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByTestId('login-email').fill(email);
  await page.getByTestId('login-password').fill(password);
  await page.getByTestId('login-submit').click();
}

/** A person with everything done, already in the app. */
export async function newPerson(page: Page, name: string) {
  const email = newEmail(name.split(' ')[0].toLowerCase());
  await fillSignUp(page, name, email);
  await expect(page.getByTestId('screen-confirm')).toBeVisible();
  await page.goto(await linkFor(page.request, email, 'signup'));
  await finishOnboarding(page);
  return email;
}

/** What the page complained about, except the pictures of the network of the test. */
export function listenForErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  return errors;
}

/** Changes the local database, for what depends on the clock. Never reaches another one. */
export const sql = (query: string, isBare = false) =>
  execFileSync(
    'docker',
    [
      'exec',
      'supabase_db_zella',
      'psql',
      '-U',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
      ...(isBare ? ['-At'] : []),
      '-c',
      query,
    ],
    { encoding: 'utf8' },
  );

/** What an authenticator app would show. */
export function codeFor(secret: string, now = Date.now()) {
  const bits = [...secret.replace(/=+$/, '')]
    .map((c) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5, '0'))
    .join('');
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)));
  const time = Buffer.alloc(8);
  time.writeBigUInt64BE(BigInt(Math.floor(now / 30_000)));
  const hash = createHmac('sha1', key).update(time).digest();
  const start = hash[19] & 15;
  return String((hash.readUInt32BE(start) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
