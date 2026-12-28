import { readFile } from 'node:fs/promises';

import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import {
  finishOnboarding,
  linkFor,
  listenForErrors,
  newPerson,
  PASSWORD,
  signIn,
  sql,
} from './world';

/*
 * The whole story, from the first screen to an account that is gone, with what the other files do not
 * look at. It also runs on the published site, with three confirmed accounts that are erased at the end:
 *   PROOF_URL=https://… PROOF_API=https://….supabase.co PROOF_KEY=<public key>
 *   PROOF_PEOPLE='[{"email":"…","password":"…"}, …]' npm run e2e:proof
 * There, what needs the clock of the database or the mailbox is left out, and said so.
 */
test.describe.configure({ mode: 'serial', timeout: 120_000 });

const API = process.env.PROOF_API ?? 'http://127.0.0.1:54321';
const people = JSON.parse(process.env.PROOF_PEOPLE ?? '[]') as {
  email: string;
  password: string;
}[];
const isPublished = Boolean(process.env.PROOF_URL);

const NAMES = ['Ana Souza', 'Bruno Melo', 'Carla Dias'];
const mark = Date.now().toString(36);
const contexts: BrowserContext[] = [];
const emails: string[] = [];
const ids: string[] = [];
const errors: string[][] = [];
let ana: Page, bruno: Page, carla: Page;
let key = process.env.PROOF_KEY ?? '';
let thread = '';
let postId = '';

const passwordOf = (i: number) => people[i]?.password ?? PASSWORD;
const idOf = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('zella.session')!).state.userId as string);

/** What somebody with the address of the server and an account can ask, without the app. */
async function direct(who: number, path: string, body?: unknown, method = body ? 'POST' : 'GET') {
  const entered = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ email: emails[who], password: passwordOf(who) }),
  });
  const { access_token: token } = (await entered.json()) as { access_token?: string };
  if (!token) return { status: entered.status, body: null as unknown };
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      apikey: key,
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      prefer: 'return=representation',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, body: (await response.json().catch(() => null)) as unknown };
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000);
  for (let i = 0; i < 3; i++) contexts.push(await browser.newContext({ acceptDownloads: true }));
  const pages = await Promise.all(contexts.map((context) => context.newPage()));
  [ana, bruno, carla] = pages;
  ana.on('request', (request) => (key ||= request.headers().apikey ?? ''));
  for (const [i, page] of pages.entries()) {
    errors.push(listenForErrors(page));
    if (people[i]) {
      emails.push(people[i].email);
      await signIn(page, people[i].email, people[i].password);
      await finishOnboarding(page);
    } else emails.push(await newPerson(page, NAMES[i]));
    ids.push(await idOf(page));
  }
});
test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('2. a photo is published, and who made it hears about the answer without reloading', async () => {
  await ana.goto(`/profile/${ids[1]}`);
  await ana.getByTestId(`connect-${ids[1]}`).first().click();
  await bruno.goto('/people?tab=requests');
  await bruno.getByTestId(`accept-${ids[0]}`).click();

  await ana.goto('/post/new');
  await ana.getByTestId('post-text').fill(`Treino na orla ${mark}`);
  const chooser = ana.waitForEvent('filechooser');
  await ana.getByTestId('add-photo-posts').click();
  await (await chooser).setFiles('assets/images/icon.png');
  await expect(ana.getByTestId('photo-0')).toBeVisible({ timeout: 20_000 });
  await ana.getByTestId('publish').click();
  await expect(ana.getByTestId('screen-home')).toBeVisible();
  await ana.goto('/notifications');
  await expect(ana.getByTestId('screen-notifications')).toBeVisible();
  await ana.waitForTimeout(1500);

  await bruno.goto('/home');
  const post = bruno
    .locator('[data-testid^="post-"]', { hasText: `Treino na orla ${mark}` })
    .first();
  await expect(post.locator('img[src*="/object/sign/posts/"]').first()).toBeVisible();
  postId = (await post.getAttribute('data-testid'))!.replace('post-', '');
  await bruno.getByTestId(`kudos-${postId}`).first().click();
  await bruno.goto(`/post/${postId}`);
  await bruno.getByTestId('comment-input').fill('Bora amanhã?');
  await bruno.getByTestId('comment-send').click();
  // Ana never touched the screen.
  await expect(ana.getByText(/comentou/).first()).toBeVisible({ timeout: 15_000 });
});

test('3. they talk, and Carla reads nothing of it, not even without the app', async () => {
  await ana.goto(`/profile/${ids[1]}`);
  await ana.getByTestId('profile-message').click();
  await expect(ana.getByTestId('screen-thread')).toBeVisible();
  thread = new URL(ana.url()).pathname.split('/').pop()!;
  await bruno.goto(`/messages/${thread}`);
  await expect(bruno.getByTestId('screen-thread')).toBeVisible();
  await bruno.waitForTimeout(1500);
  await ana.getByTestId('message-input').fill(`Segredo ${mark}`);
  await ana.getByTestId('message-send').click();
  await expect(bruno.getByText(`Segredo ${mark}`)).toBeVisible();

  const hers = await direct(0, `/rest/v1/messages?select=text&thread_id=eq.${thread}`);
  const table = await direct(2, `/rest/v1/messages?select=text&thread_id=eq.${thread}`);
  const read = await direct(2, '/rest/v1/rpc/messages', { thread });
  const write = await direct(2, '/rest/v1/rpc/send_message', {
    id: crypto.randomUUID(),
    thread,
    text: 'Oi',
  });
  for (const answer of [table, read, write])
    expect(JSON.stringify(answer.body)).not.toContain(mark);
  if (hers.status === 200) expect(table.body).toEqual([]);
  expect(read.status).toBeGreaterThanOrEqual(400);
  expect(write.status).toBeGreaterThanOrEqual(400);
});

test('what the server decides cannot be written by the person', async () => {
  for (const patch of [{ xp: 99999 }, { status: 'active' }, { followers_count: 5 }]) {
    const answer = await direct(1, `/rest/v1/profiles?id=eq.${ids[1]}`, patch, 'PATCH');
    expect(answer.status, JSON.stringify(patch)).toBeGreaterThanOrEqual(400);
  }
  const other = await direct(1, `/rest/v1/profiles?id=eq.${ids[0]}`, { bio: 'x' }, 'PATCH');
  expect(other.status >= 400 || (other.body as unknown[]).length === 0).toBe(true);
  for (const [table, row] of [
    ['entitlements', { user_id: ids[1] }],
    ['staff', { user_id: ids[1], role: 'admin' }],
    ['xp_entries', { user_id: ids[1], reason: 'workout', source_id: 'x', amount: 500 }],
  ] as const)
    expect((await direct(1, `/rest/v1/${table}`, row)).status, table).toBeGreaterThanOrEqual(400);
  const link = await direct(
    1,
    `/rest/v1/profiles?id=eq.${ids[1]}`,
    { links: ['javascript:alert(1)'] },
    'PATCH',
  );
  expect(link.status).toBeGreaterThanOrEqual(400);
});

test('text with code in it is only text', async () => {
  await ana.goto('/post/new');
  await ana.getByTestId('post-text').fill(`<img src=x onerror="document.title='${mark}'"> oi`);
  await ana.getByTestId('publish').click();
  await expect(ana.getByTestId('screen-home')).toBeVisible();
  await bruno.goto(`/profile/${ids[0]}`);
  await bruno.goto('/home');
  await expect(bruno.getByText('<img src=x').first()).toBeVisible();
  expect(await bruno.title()).not.toBe(mark);
});

test('a page dressed up as a photo never opens as a page', async ({ page }) => {
  const entered = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'content-type': 'application/json' },
    body: JSON.stringify({ email: emails[1], password: passwordOf(1) }),
  });
  const { access_token: token } = (await entered.json()) as { access_token: string };
  const headers = { apikey: key, authorization: `Bearer ${token}` };
  const send = (name: string, type: string) =>
    fetch(`${API}/storage/v1/object/posts/${ids[1]}/${name}`, {
      method: 'POST',
      headers: { ...headers, 'content-type': type },
      body: '<script>alert(1)</script>',
    });
  expect((await send(`${crypto.randomUUID()}.html`, 'text/html')).ok).toBe(false);
  expect((await send(`${crypto.randomUUID()}.jpg`, 'text/html')).ok).toBe(false);
  // With a lie about the type it is kept as a photo that does not open, and never as a page.
  const name = `${crypto.randomUUID()}.jpg`;
  expect((await send(name, 'image/jpeg')).ok).toBe(true);
  const signed = await fetch(`${API}/storage/v1/object/sign/posts/${ids[1]}/${name}`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({ expiresIn: 60 }),
  });
  const { signedURL } = (await signed.json()) as { signedURL: string };
  let isRun = false;
  page.on('dialog', (dialog) => {
    isRun = true;
    void dialog.dismiss();
  });
  await page.goto(`${API}/storage/v1${signedURL}`);
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.contentType)).toBe('image/jpeg');
  expect(isRun).toBe(false);
});

test('4. a check-in counts once', async () => {
  test.skip(isPublished, 'needs the clock of the database');
  const [community, event] = [crypto.randomUUID(), crypto.randomUUID()];
  sql(`insert into public.communities (id, name, kind, sports, city, neighborhood, description, founder_id)
       values ('${community}', 'Clube ${mark}', 'club', '{run}', 'rj', 'Ipanema', 'Treinos', '${ids[0]}');
       insert into public.community_members (community_id, user_id, role) values ('${community}', '${ids[0]}', 'founder') on conflict do nothing`);
  await direct(0, '/rest/v1/rpc/create_event', {
    id: event,
    input: {
      communityId: community,
      name: `Rodagem ${mark}`,
      sport: 'run',
      neighborhood: 'Ipanema',
      venue: 'Posto 9',
      startsAt: new Date(Date.now() + 86_400_000).toISOString(),
      level: 'all',
      description: 'Ritmo leve.',
      capacity: 10,
      price: 0,
    },
  });
  await bruno.goto(`/event/${event}`);
  await bruno.getByTestId('event-go').click();
  await expect(bruno.getByTestId('event-status')).toBeVisible();
  sql(
    `update public.events set starts_at = now() + interval '1 hour', ends_at = now() + interval '3 hours' where id = '${event}'`,
  );
  await ana.goto(`/event/${event}/checkin`);
  const code = (await ana.getByTestId('checkin-code').innerText()).replace(/\D/g, '');
  await Promise.all(
    Array.from({ length: 5 }, () => direct(1, '/rest/v1/rpc/check_in', { event, code })),
  );
  const count = (from: string) => sql(`select count(*) from ${from}`, true).trim();
  expect(count(`public.event_checkins where event_id = '${event}' and user_id = '${ids[1]}'`)).toBe(
    '1',
  );
  expect(count(`public.xp_entries where user_id = '${ids[1]}' and reason = 'checkin'`)).toBe('1');
});

test('6. blocked: nowhere to be found, on either side', async () => {
  await ana.goto(`/profile/${ids[1]}`);
  await ana.getByTestId('safety-menu').click();
  await ana.getByTestId('menu-block').click();
  await ana.getByTestId('confirm').click();
  await expect(ana.getByTestId('screen-profile')).toBeHidden();
  for (const [page, me, other] of [
    [ana, 0, 1],
    [bruno, 1, 0],
  ] as const) {
    await page.goto(`/profile/${ids[other]}`);
    await expect(page.getByText('Perfil não encontrado')).toBeVisible();
    for (const [name, body] of [
      ['feed', { tab: 'forYou' }],
      ['search', { query: NAMES[other] }],
      ['suggestions', { in_city: 'rj' }],
      ['my_network', { wanted: 'connected' }],
      ['notifications', {}],
      ['stories', {}],
    ] as const) {
      const answer = await direct(me, `/rest/v1/rpc/${name}`, body);
      expect(JSON.stringify(answer.body), `${name} of ${me}`).not.toContain(ids[other]);
    }
  }
  expect((await direct(1, '/rest/v1/rpc/get_post', { id: postId })).body).toMatchObject({
    message: 'not_found',
  });
  const write = await direct(1, '/rest/v1/rpc/send_message', {
    id: crypto.randomUUID(),
    thread,
    text: 'Oi',
  });
  expect(write.status).toBeGreaterThanOrEqual(400);
});

test('7. a new password, on another device, and everything is there', async ({ browser }) => {
  const other = await browser.newPage();
  if (isPublished) await signIn(other, emails[0], passwordOf(0));
  else {
    await other.goto('/forgot');
    await other.getByTestId('forgot-email').fill(emails[0]);
    await other.getByTestId('forgot-submit').click();
    await expect(other.getByTestId('forgot-sent')).toBeVisible();
    await other.goto(await linkFor(other.request, emails[0], 'recovery'));
    await other.getByTestId('password-next').fill('outra-senha-forte-7');
    await other.getByTestId('password-repeat').fill('outra-senha-forte-7');
    await other.getByTestId('password-submit').click();
  }
  await expect(other.getByTestId('screen-home')).toBeVisible();
  await other.goto(`/post/${postId}`);
  await expect(other.getByText(`Treino na orla ${mark}`).first()).toBeVisible();
  await other.goto('/messages');
  await expect(other.getByTestId('screen-messages')).toBeVisible();
  await other.close();
});

test('8. takes the data, erases the account, and nothing is left', async () => {
  await bruno.goto('/post/new');
  await bruno.getByTestId('post-text').fill(`Última ${mark}`);
  const chooser = bruno.waitForEvent('filechooser');
  await bruno.getByTestId('add-photo-posts').click();
  await (await chooser).setFiles('assets/images/icon.png');
  await expect(bruno.getByTestId('photo-0')).toBeVisible({ timeout: 20_000 });
  await bruno.getByTestId('publish').click();
  await expect(bruno.getByTestId('screen-home')).toBeVisible();

  await bruno.goto('/settings');
  const download = bruno.waitForEvent('download');
  await bruno.getByTestId('settings-export').click();
  // An open phone is not enough.
  await bruno.getByTestId('export-password').fill('nao-e-essa-123');
  await bruno.getByTestId('export-confirm').click();
  await expect(bruno.getByText('A senha atual não é essa.')).toBeVisible();
  await bruno.getByTestId('export-password').fill(passwordOf(1));
  await bruno.getByTestId('export-confirm').click();
  const saved = await readFile((await (await download).path())!, 'utf8');
  expect(saved).toContain(emails[1]);
  expect(saved).toContain(`Última ${mark}`);
  // The words of Ana are hers.
  expect(saved).not.toContain(emails[0]);

  const photos = isPublished
    ? null
    : () =>
        sql(
          `select count(*) from storage.objects where name like '%${ids[1]}%' or owner_id = '${ids[1]}'`,
          true,
        ).trim();
  if (photos) expect(photos()).not.toBe('0');
  await bruno.goto('/settings/delete');
  await bruno.getByTestId('delete-password').fill(passwordOf(1));
  await bruno.getByTestId('delete-confirm').click();
  await expect(bruno.getByTestId('screen-welcome')).toBeVisible({ timeout: 20_000 });
  expect((await direct(1, '/rest/v1/profiles?select=id')).body).toBeNull();
  const profile = await direct(2, '/rest/v1/rpc/get_user', { person: ids[1] });
  expect(JSON.stringify(profile.body)).not.toContain('Bruno');
  if (photos) await expect.poll(photos, { timeout: 30_000 }).toBe('0');
});

test('10. next to real accounts there is no demo, no pretend Pro and no screen of development', async ({
  page,
}) => {
  await page.goto('/welcome');
  await expect(page.getByTestId('welcome-login')).toBeVisible();
  await expect(page.getByTestId('welcome-demo')).toHaveCount(0);
  // Who was in the demo of an earlier version, or writes the session by hand.
  await page.evaluate(() =>
    window.localStorage.setItem(
      'zella.session',
      JSON.stringify({ state: { userId: 'u_me', isReal: false, onboarded: true }, version: 2 }),
    ),
  );
  for (const path of ['/home', '/dev/ui', '/dev/data', '/settings', '/pro']) {
    await page.goto(path);
    await expect(page.getByTestId('screen-welcome')).toBeVisible();
  }
});

test('nobody saw an error, and the accounts of the test go away', async () => {
  expect(errors.map((list) => list.filter((line) => !/status of 4\d\d/.test(line)))).toEqual([
    [],
    [],
    [],
  ]);
  // The local database is thrown away.
  if (!isPublished) return;
  for (const [i, page] of [ana, carla].entries()) {
    await page.goto('/settings/delete');
    await page.getByTestId('delete-password').fill(passwordOf(i * 2));
    await page.getByTestId('delete-confirm').click();
    await expect(page.getByTestId('screen-welcome')).toBeVisible({ timeout: 20_000 });
  }
});
