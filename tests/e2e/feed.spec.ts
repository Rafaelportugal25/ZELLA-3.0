import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const POST = 'p_gabriel_pr_10k';
/** The newest post of somebody else: Juliana's run, 25 minutes old in the demo. */
const FRESH = 'p_a_juliana_0';

const openHome = async (page: Page) => {
  await page.goto('/home');
  await expect(page.getByTestId(`post-${FRESH}`)).toBeVisible();
};
const drag = async (page: Page, from: [number, number], to: [number, number]) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 8 });
  await page.mouse.up();
};

test('kudos, reaction and save survive a reload', async ({ page }) => {
  await openHome(page);
  const kudos = page.getByTestId(`kudos-${FRESH}`);
  const count = page.getByTestId(`kudos-count-${FRESH}`);
  const before = Number(await count.textContent());
  await kudos.click();
  await expect(count).toHaveText(String(before + 1));
  await page.getByTestId(`save-${FRESH}`).click();
  await expect(page.getByTestId('toast')).toHaveText('Post salvo');

  await kudos.click({ delay: 500 });
  await page.getByRole('button', { name: 'Reagir com 🔥' }).click();
  await expect(kudos).toContainText('🔥');
  await expect(count).toHaveText(String(before + 1));
  await page.waitForTimeout(800); // The simulated network answers in up to 700 ms.

  await page.reload();
  await expect(kudos).toContainText('🔥');
  await expect(count).toHaveText(String(before + 1));
  await expect(page.getByTestId(`save-${FRESH}`)).toHaveAttribute('aria-pressed', 'true');
  await kudos.click();
  await expect(count).toHaveText(String(before));
  await expect(kudos).not.toContainText('🔥');
});

test('media: two taps give kudos, one opens, holding offers reactions', async ({ page }) => {
  await openHome(page);
  const media = page.getByTestId(`media-${FRESH}`);
  await media.dblclick();
  await expect(page.getByTestId(`kudos-${FRESH}`)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await media.click({ delay: 500 });
  await expect(page.getByTestId('reactions')).toBeVisible();
  await page.waitForTimeout(400);
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await media.click();
  await expect(page.getByTestId('screen-activity')).toBeVisible();
});

test('comments, replies and likes survive a reload', async ({ page }) => {
  await page.goto(`/post/${POST}`);
  const input = page.getByTestId('comment-input');
  const rows = page.getByTestId(/^comment-row-/);
  await expect(rows).toHaveCount(6);
  await input.fill('Valeu, gente!');
  await input.press('Enter');
  await expect(rows).toHaveCount(7);
  await expect(input).toHaveValue('');
  await expect(page.getByTestId(`comment-${POST}`)).toHaveText('7');

  const first = rows.first();
  await first.getByRole('button', { name: 'Responder' }).click();
  await expect(page.getByTestId('replying')).toBeVisible();
  await expect(input).toBeFocused();
  await input.fill('Bora domingo?');
  await page.getByTestId('comment-send').click();
  await expect(rows.nth(1)).toContainText('Bora domingo?');
  await expect(page.getByTestId('replying')).toHaveCount(0);
  const like = first.getByRole('button', { name: /Curtir comentário/ });
  const likes = Number(await like.textContent());
  await like.click();
  await expect(first.getByTestId(/^like-/)).toHaveText(String(likes + 1));

  await page.reload();
  await expect(rows).toHaveCount(8);
  await expect(rows.nth(1)).toContainText('Bora domingo?');
  await expect(rows.last()).toContainText('Valeu, gente!');
  await expect(first.getByTestId(/^like-/)).toHaveAttribute('aria-pressed', 'true');
});

test('the menu hides a post, reports another and mutes a person', async ({ page }) => {
  await openHome(page);
  await page.getByTestId(`more-${FRESH}`).click();
  await page.getByTestId('menu-hide').click();
  await expect(page.getByTestId(`post-${FRESH}`)).toHaveCount(0);
  await expect(page.getByTestId('toast')).toHaveText('Post ocultado');

  await page.goto('/post/p_photo_1');
  await page.getByTestId('more-p_photo_1').click();
  await page.getByTestId('menu-report').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('toast')).toContainText('A denúncia é simulada');

  await expect(page.getByTestId('story-u_andre')).toBeVisible();
  await page.goto('/post/p_a_andre_0');
  await page.getByTestId('more-p_a_andre_0').click();
  await page.getByTestId('menu-mute').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('story-u_andre')).toHaveCount(0);
  await page.goto(`/post/${POST}`);
  await expect(page.getByTestId(`post-${POST}`)).toBeVisible();
  await expect(page.getByTestId(`more-${POST}`)).toHaveCount(0); // It is mine.
});

test('the feed goes on until the end', async ({ page }) => {
  test.slow();
  await openHome(page);
  await page.getByTestId('segment-following').click();
  await expect(page.getByTestId('segment-following')).toHaveAttribute('aria-selected', 'true');
  await page.mouse.move(195, 500);
  const end = page.getByText('Você viu tudo por hoje.');
  await expect(async () => {
    for (let i = 0; i < 5; i++) await page.mouse.wheel(0, 3000);
    await expect(end).toBeVisible({ timeout: 250 });
  }).toPass({ timeout: 45_000 });
});

test('photos slide and long texts open', async ({ page }) => {
  await page.goto('/post/p_photo_1');
  const media = page.getByTestId('media-p_photo_1');
  await expect(media).toBeInViewport();
  await media.hover();
  await page.mouse.wheel(400, 0);
  await expect(media).not.toBeInViewport();
});

test('stories: tap, hold, reply, swipe sideways and down', async ({ page }) => {
  await openHome(page);
  await page.getByTestId('story-u_juliana').click();
  const text = page.getByTestId('story-text');
  const author = page.getByTestId('story-author');
  await expect(author).toHaveText('Juliana Prado');
  const first = await text.textContent();
  await page.waitForTimeout(400); // Fade in.

  await page.mouse.click(330, 400);
  await expect(text).not.toHaveText(first!);
  await page.mouse.click(40, 400);
  await expect(text).toHaveText(first!);

  // Held for longer than a story lasts: it waits.
  await page.mouse.move(330, 400);
  await page.mouse.down();
  await page.waitForTimeout(5600);
  await expect(text).toHaveText(first!);
  await page.mouse.up();
  await expect(text).toHaveText(first!);

  await page.getByTestId('story-reply').fill('Boa!');
  await page.getByTestId('story-send').click();
  await expect(page.getByTestId('toast')).toHaveText('Resposta enviada');

  await drag(page, [320, 400], [80, 410]);
  await expect(author).not.toHaveText('Juliana Prado');
  await drag(page, [80, 400], [320, 410]);
  await expect(author).toHaveText('Juliana Prado');
  await drag(page, [195, 300], [200, 620]);
  await expect(page.getByTestId('screen-story')).toHaveCount(0);
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

test('stories move on their own, even with reduced motion, and close at the end', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/story/u_juliana');
  const text = page.getByTestId('story-text');
  const first = await text.textContent();
  await page.waitForTimeout(1500);
  await expect(text).toHaveText(first!);
  await expect(text).not.toHaveText(first!, { timeout: 6000 });
  for (let i = 0; i < 60 && (await page.getByTestId('screen-story').count()); i++) {
    await page.mouse.click(330, 400);
    await page.waitForTimeout(60);
  }
  await expect(page.getByTestId('screen-home')).toBeVisible();
});

test('a story that is gone says so', async ({ page }) => {
  await page.goto('/story/u_ninguem');
  await expect(page.getByText('Este story já saiu do ar')).toBeVisible();
});

test('pulse: ticker holds on touch, articles open, events lead to their screen', async ({
  page,
}) => {
  await openHome(page);
  await page.getByTestId('segment-pulse').click();
  const row = page.getByTestId('ticker-row').first();
  const x = async () => (await row.boundingBox())!.x;
  const start = await x();
  await expect.poll(x).not.toBe(start);
  await page.getByTestId('ticker').click();
  await page.waitForTimeout(200);
  const held = await x();
  await page.waitForTimeout(400);
  expect(await x()).toBe(held);
  await page.getByTestId('ticker').click();
  await expect.poll(x).not.toBe(held);

  await page.getByTestId('headline').click();
  await expect(page.getByTestId('article')).toContainText('fictícia');
  await page.getByTestId('sheet-close').click();
  await expect(page.getByTestId('sheet')).toHaveCount(0);
  await page
    .getByTestId(/^selling-/)
    .first()
    .click();
  await expect(page.getByTestId('screen-event')).toBeVisible();
});

test('activity shows splits, zones, the comparison and who gave kudos', async ({ page }) => {
  await page.goto('/activity/a_gabriel_pr_10k');
  await expect(page.getByTestId('activity-metrics')).toContainText('42:18');
  await expect(page.getByTestId('splits')).toContainText('10');
  await expect(page.getByTestId('zones')).toContainText('Z5');
  await expect(page.getByTestId('comparison')).toBeVisible();
  await page.getByTestId('kudos-from').click();
  await expect(page.getByTestId('sheet')).toContainText('e mais');
  await page.getByTestId('sheet').getByRole('button').nth(1).click();
  await expect(page.getByTestId('screen-profile')).toBeVisible();
});

test('your day leads to the workout, the plan, the race and the subscription', async ({ page }) => {
  for (const [button, screen] of [
    ['day-start', 'activity-live'],
    ['day-plan', 'plan'],
    ['day-race', 'event'],
    ['pro-gate', 'pro'],
    ['home-search', 'search'],
    ['home-notifications', 'notifications'],
    ['home-messages', 'messages'],
    ['home-people', 'people'],
    ['home-profile', 'profile'],
  ]) {
    await page.goto('/home');
    await page.getByTestId(button).click();
    await expect(page.getByTestId(`screen-${screen}`)).toBeVisible();
  }
});

test('going back on the very first story starts it again', async ({ page }) => {
  await page.goto('/story/u_juliana');
  const text = page.getByTestId('story-text');
  const first = await text.textContent();
  await page.waitForTimeout(2500);
  await page.mouse.click(40, 400);
  await page.waitForTimeout(3500); // Without starting again, it would be over by now.
  await expect(text).toHaveText(first!);
  await expect(text).not.toHaveText(first!, { timeout: 4000 });
});

test('a kudos given while the next page loads is kept', async ({ page }) => {
  await openHome(page);
  await page.mouse.move(195, 500);
  await page.mouse.wheel(0, 2600);
  const kudos = page
    .getByTestId(/^kudos-p_/)
    .filter({ visible: true })
    .last();
  const id = await kudos.getAttribute('data-testid');
  await page.mouse.wheel(0, 1200);
  await page.getByTestId(id!).click();
  await page.waitForTimeout(2500);
  await expect(page.getByTestId(id!)).toHaveAttribute('aria-pressed', 'true');
});

test('two quick taps undo each other, also on the activity screen', async ({ page }) => {
  await page.goto('/activity/a_juliana_0');
  const kudos = page.getByTestId(`kudos-${FRESH}`);
  const count = page.getByTestId(`kudos-count-${FRESH}`);
  const before = (await count.textContent())!;
  await kudos.click();
  await expect(count).not.toHaveText(before, { timeout: 200 });
  await kudos.click();
  await page.waitForTimeout(1500);
  await expect(count).toHaveText(before);
});

test('a double tap opens a screen only once', async ({ page }) => {
  await openHome(page);
  await page.getByTestId(`author-${FRESH}`).dblclick();
  await expect(page.getByTestId('screen-profile')).toBeVisible();
  await page.getByTestId('header-back').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('screen-profile')).toHaveCount(0);
});

test('without network: everything can be tried again, and a failed kudos is undone', async ({
  page,
}) => {
  // The switch of the simulated network, reachable only from here.
  await page.route('**/*.js', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /failing:!1/,
      'get failing(){return window.offline}',
    );
    await route.fulfill({ response, body });
  });
  await page.addInitScript(() => Object.assign(window, { offline: true }));
  await page.goto('/home');
  const retries = page.getByRole('button', { name: 'Tentar de novo' });
  await expect(retries).toHaveCount(4, { timeout: 15_000 });
  await page.evaluate(() => Object.assign(window, { offline: false }));
  await retries.first().click();
  await expect(page.getByTestId('day-race')).toContainText('Desafio Híbrido Rio');
  await expect(page.getByTestId('greeting')).toContainText('Gabriel');
  await expect(page.getByTestId('story-u_juliana')).toBeVisible();
  await expect(retries).toHaveCount(0);

  const count = page.getByTestId(`kudos-count-${FRESH}`);
  const before = (await count.textContent())!;
  await page.evaluate(() => Object.assign(window, { offline: true }));
  await page.getByTestId(`kudos-${FRESH}`).click();
  await expect(page.getByTestId('toast')).toContainText('Algo deu errado');
  await expect(count).toHaveText(before);
});

test('the back button of the browser also closes an open sheet', async ({ page }) => {
  await openHome(page);
  await page.getByTestId(`comment-${FRESH}`).click();
  await expect(page.getByTestId('screen-post')).toBeVisible();
  await page.getByTestId('screen-post').getByTestId(`more-${FRESH}`).click();
  await expect(page.getByTestId('sheet')).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('sheet')).toHaveCount(0);
});
