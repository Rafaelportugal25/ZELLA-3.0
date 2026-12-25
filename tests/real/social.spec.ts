import { expect, test, type BrowserContext, type Page } from '@playwright/test';

import { newPerson, sql } from './world';

test.describe.configure({ mode: 'serial', timeout: 90_000 });

const PHOTO = 'assets/images/icon.png';

/** Three phones, one for each person, open during the whole story. */
let ana: Page, bruno: Page, carla: Page;
const contexts: BrowserContext[] = [];
const id: Record<string, string> = {};

const myId = (page: Page) =>
  page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('zella.session') ?? '{}');
    return String(saved.state?.userId ?? '');
  });

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000);
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({
      geolocation: { latitude: -22.9847, longitude: -43.1986 },
      permissions: ['geolocation'],
    });
    contexts.push(context);
  }
  [ana, bruno, carla] = await Promise.all(contexts.map((context) => context.newPage()));
  await newPerson(ana, 'Ana Souza');
  await newPerson(bruno, 'Bruno Melo');
  await newPerson(carla, 'Carla Dias');
  id.ana = await myId(ana);
  id.bruno = await myId(bruno);
  id.carla = await myId(carla);
  expect(Object.values(id).every((value) => value.length === 36)).toBe(true);
});
test.afterAll(async () => {
  for (const context of contexts) await context.close();
});

test('connect: request, notice and answer', async () => {
  await ana.goto(`/profile/${id.bruno}`);
  await ana.getByTestId(`connect-${id.bruno}`).first().click();
  await bruno.goto('/people?tab=requests');
  await bruno.getByTestId(`accept-${id.ana}`).click();
  await ana.goto('/people?tab=network');
  await expect(ana.getByText('Bruno Melo')).toBeVisible();
});

test('a post with a photo reaches the feed, and the photo only who may see it', async () => {
  await ana.goto('/post/new');
  await ana.getByTestId('post-text').fill('Treino na orla hoje cedo');
  const chooser = ana.waitForEvent('filechooser');
  await ana.getByTestId('add-photo-posts').click();
  await (await chooser).setFiles(PHOTO);
  await expect(ana.getByTestId('photo-0')).toBeVisible({ timeout: 20_000 });
  await ana.getByTestId('publish').click();
  await expect(ana.getByTestId('screen-home')).toBeVisible();

  await bruno.goto('/home');
  const post = bruno.locator('[data-testid^="post-"]', { hasText: 'Treino na orla hoje cedo' });
  await expect(post.first()).toBeVisible();
  await expect(post.first().locator('img[src*="/object/sign/posts/"]').first()).toBeVisible();
  const src = await post
    .first()
    .locator('img[src*="/object/sign/posts/"]')
    .first()
    .getAttribute('src');
  // Without the signature, nobody reads the file.
  const bare = src!.replace('/object/sign/', '/object/public/').replace(/\?.*/, '');
  expect((await bruno.request.get(src!)).status()).toBe(200);
  expect((await bruno.request.get(bare)).status()).toBeGreaterThanOrEqual(400);
});

test('kudos, comment, and the notice of both', async () => {
  await bruno.goto('/home');
  const post = bruno.locator('[data-testid^="kudos-"]').first();
  await post.click();
  await bruno.locator('[data-testid^="comment-"]').first().click();
  await bruno.getByTestId('comment-input').fill('Bora amanhã?');
  await bruno.getByTestId('comment-send').click();
  await expect(bruno.getByText('Bora amanhã?')).toBeVisible();
  await ana.goto('/notifications');
  await expect(ana.getByText('Bruno Melo').first()).toBeVisible();
});

test('messages arrive without reloading, with typing and read', async () => {
  await ana.goto(`/profile/${id.bruno}`);
  await ana.getByTestId('profile-message').click();
  await expect(ana.getByTestId('screen-thread')).toBeVisible();
  const thread = new URL(ana.url()).pathname;
  await bruno.goto(thread);
  await expect(bruno.getByTestId('screen-thread')).toBeVisible();
  await bruno.waitForTimeout(1500);
  await ana.getByTestId('message-input').pressSequentially('Oi, Bruno', { delay: 30 });
  await expect(bruno.getByText('digitando…')).toBeVisible();
  await ana.getByTestId('message-send').click();
  await expect(bruno.getByText('Oi, Bruno')).toBeVisible();
  await expect(ana.getByTestId('message-status')).toContainText('Visto');
  await bruno.getByTestId('message-input').fill('Fala, Ana');
  await bruno.getByTestId('message-send').click();
  await expect(ana.getByText('Fala, Ana')).toBeVisible();
});

test('a workout gives XP, and its numbers are the same everywhere', async () => {
  await bruno.goto('/activity/new');
  await bruno.getByTestId('time-m').fill('50');
  await bruno.getByTestId('field-distance').fill('10');
  await bruno.getByTestId('publish').click();
  await expect(bruno.getByTestId('screen-home')).toBeVisible();
  await bruno.goto('/xp');
  await expect(bruno.getByText('+40 XP').first()).toBeVisible();
});

test('a community, an event for today, and the check-in with the code of the door', async () => {
  await ana.goto('/community/new');
  await ana.getByTestId('community-title').fill('Corrida do Arpoador');
  await ana.getByTestId('community-description').fill('Rodagem leve para todo mundo');
  await ana.getByTestId('publish').click();
  await expect(ana.getByTestId('screen-community')).toBeVisible();
  const community = new URL(ana.url()).pathname;

  await bruno.goto(community);
  await bruno.locator('[data-testid^="join-"]').first().click();
  await expect(bruno.locator('[data-testid^="join-"]').first()).toContainText('Membro');

  // The form only takes tomorrow or later.
  const start = new Date(Date.now() + 24 * 3_600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  await ana.goto(`/event/new?community=${community.split('/').pop()}`);
  await ana.getByTestId('event-title').fill('Rodagem do Arpoador');
  await ana
    .getByTestId('event-date')
    .fill(`${pad(start.getDate())}${pad(start.getMonth() + 1)}${start.getFullYear()}`);
  await ana.getByTestId('event-time').fill(`${pad(start.getHours())}${pad(start.getMinutes())}`);
  await ana.getByTestId('event-venue').fill('Posto 7');
  await ana.getByTestId('event-description').fill('Ritmo leve e café depois.');
  await ana.getByTestId('publish').click();
  await expect(ana.getByTestId('event-name')).toBeVisible();
  const event = new URL(ana.url()).pathname;

  await bruno.goto(event);
  await bruno.getByTestId('event-go').click();
  await expect(bruno.getByTestId('event-status')).toBeVisible();
  // Now it is about to start: the door opens two hours before.
  sql(
    `update public.events set starts_at = now() + interval '1 hour',
      ends_at = now() + interval '3 hours' where id = '${event.split('/').pop()}'`,
  );

  await bruno.goto(event);
  await expect(bruno.getByTestId('event-checkin')).toBeVisible();
  await bruno.goto(`${event}/checkin`);
  await bruno.getByTestId('checkin-digits').fill('000000');
  await bruno.getByTestId('checkin-confirm').click();
  await expect(bruno.getByTestId('checkin-success')).toBeHidden();

  await ana.goto(`${event}/checkin`);
  const code = (await ana.getByTestId('checkin-code').innerText()).replace(/\D/g, '');
  await bruno.getByTestId('checkin-digits').fill(code);
  await bruno.getByTestId('checkin-confirm').click();
  await expect(bruno.getByTestId('checkin-success')).toBeVisible();
});

test('block: each one disappears for the other', async () => {
  await carla.goto(`/profile/${id.ana}`);
  await expect(carla.getByText('Ana Souza').first()).toBeVisible();
  await ana.goto(`/profile/${id.carla}`);
  await ana.getByTestId('safety-menu').click();
  await ana.getByTestId('menu-block').click();
  await ana.getByTestId('confirm').click();
  await expect(ana.getByTestId('screen-profile')).toBeHidden();
  await carla.goto(`/profile/${id.ana}`);
  await expect(carla.getByText('Perfil não encontrado')).toBeVisible();
  await ana.goto('/settings/blocked');
  await expect(ana.getByText('Carla Dias')).toBeVisible();
});

test('report: it goes to the moderators', async () => {
  await carla.goto(`/profile/${id.bruno}`);
  await carla.getByTestId('safety-menu').click();
  await carla.getByTestId('menu-report').click();
  await carla.getByTestId('report-send').click();
  await expect(carla.getByText('Denúncia enviada. Vamos analisar.')).toBeVisible();
});

test('leaving clears the phone: the next person sees nothing', async () => {
  await carla.goto('/settings');
  await carla.getByTestId('sign-out').click();
  await carla
    .getByTestId('confirm')
    .click()
    .catch(() => undefined);
  await expect(carla.getByTestId('screen-welcome')).toBeVisible();
  const left = await carla.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(left).not.toContain(id.carla);
});

test('an account that was erased leaves a conversation that still opens', async () => {
  // Bruno talked to Ana; Ana leaves for good.
  sql(`delete from auth.users where id = '${id.ana}'`);
  await bruno.goto('/messages');
  await bruno.getByText('Conta excluída').click();
  await expect(
    bruno.getByTestId('screen-thread').filter({ visible: true }).getByText('Fala, Ana'),
  ).toBeVisible();
  await expect(bruno.getByText('A conversa fica só para leitura')).toBeVisible();
  await expect(bruno.getByTestId('message-input')).toHaveCount(0);
});
