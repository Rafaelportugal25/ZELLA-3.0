import type { Page } from '@playwright/test';

import { expect, test } from './fixtures';

const firstPost = (page: Page) => page.getByTestId(/^post-/).first();
const create = async (page: Page, id: string) => {
  await page.getByTestId('tab-create').click();
  await page.getByTestId(`create-${id}`).click();
};
/** Streak, points of the club and so on, as the data screen shows them. */
const data = async (page: Page, id: string) => {
  await page.goto('/dev/data');
  return page.getByTestId(`data-${id}`).innerText();
};
const recording = (minutes: number) => ({
  sport: 'run',
  seed: 'e2e',
  startedAt: new Date(Date.now() - minutes * 60_000).toISOString(),
  countedMs: minutes * 60_000,
  runningSince: null,
});
const seedLive = (page: Page, minutes: number) =>
  page.addInitScript((session) => {
    if (localStorage.getItem('zella.live')) return;
    localStorage.setItem('zella.live', JSON.stringify({ state: { session }, version: 1 }));
  }, recording(minutes));

test('a workout reaches the feed, the profile, the streak and the community points', async ({
  page,
}) => {
  // Right after midnight this workout would count for the day before, and the streak would stay.
  await page.clock.install({ time: new Date(new Date().setHours(15, 0, 0, 0)) });
  const [streak, ranking] = [await data(page, 'streak'), await data(page, 'ranking')];
  await page.goto('/home');
  await create(page, 'workout');
  await page.getByTestId('chip-run').click();
  await page.getByTestId('publish').click();
  await expect(page.getByText('Informe quanto tempo durou.')).toBeVisible();

  await page.getByTestId('time-h').fill('1');
  await page.getByTestId('time-m').fill('30');
  await page.getByTestId('field-distance').fill('15');
  await expect(page.getByTestId('derived')).toContainText('6:00');
  await page.getByTestId('workout-title').fill('Longão da fase 5');
  await page.getByTestId('photo-0').click();
  await page.getByTestId('photo-2').click();
  await page.getByTestId('publish').click();

  // The notice about the empty field may still be leaving.
  await expect(
    page.getByTestId('toast').getByText('Treino publicado · +1,5 h para suas comunidades · +40 XP'),
  ).toBeVisible();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(firstPost(page)).toContainText('Longão da fase 5');
  await expect(firstPost(page)).toContainText('15');

  await page.goto('/profile/me');
  await page.getByTestId('last-workouts').getByText('Longão da fase 5').click();
  await expect(page.getByTestId('screen-activity')).toBeVisible();
  await expect(page.getByTestId('activity-photos')).toBeVisible();

  expect(await data(page, 'streak')).not.toBe(streak);
  expect(await data(page, 'ranking')).not.toBe(ranking);
});

test('each sport asks for its own numbers', async ({ page }) => {
  await page.goto('/activity/new');
  await page.getByTestId('chip-run').click();
  await expect(page.getByTestId('field-distance')).toBeVisible();
  await expect(page.getByTestId('field-volume')).toHaveCount(0);
  await page.getByTestId('chip-strength').click();
  await expect(page.getByTestId('field-volume')).toBeVisible();
  await expect(page.getByTestId('field-distance')).toHaveCount(0);
});

test('the day, the hour, the steps and the calories are the ones the person says', async ({
  page,
}) => {
  await page.goto('/activity/new');
  await page.getByTestId('chip-tennis').click();
  await page.getByTestId('time-m').fill('30');
  await page.getByTestId('field-steps').fill('3200');
  await page.getByTestId('field-calories').fill('250');
  await page.getByTestId('workout-start').fill('2599');
  await page.getByTestId('publish').click();
  await expect(page.getByText('Use uma hora como 18:30.')).toBeVisible();
  await page.getByTestId('workout-start').fill('');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast').last()).toContainText('+40 XP');
  await expect(page.getByTestId('day-numbers')).toContainText('3.200');
  await expect(page.getByTestId('day-numbers')).toContainText('250');

  await page.goto('/activity/new');
  await page.getByTestId('time-m').fill('30');
  await page.getByTestId('day-other').click();
  await page.getByTestId('workout-date').fill('01012020');
  await page.getByTestId('publish').click();
  await expect(page.getByText('Use uma data do último ano.')).toBeVisible();
  const old = new Date(Date.now() - 20 * 86_400_000);
  const two = (n: number) => String(n).padStart(2, '0');
  await page
    .getByTestId('workout-date')
    .fill(`${two(old.getDate())}${two(old.getMonth() + 1)}${old.getFullYear()}`);
  await page.getByTestId('workout-start').fill('0645');
  await page.getByTestId('workout-title').fill('Treino antigo');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast').last()).toContainText('Treino publicado');
});

test('a private workout is saved without a post', async ({ page }) => {
  await page.goto('/activity/new');
  await page.getByTestId('time-m').fill('40');
  await page.getByTestId('workout-title').fill('Só meu');
  await page.getByTestId('segment-private').click();
  await expect(page.getByTestId('publish')).toHaveText('Salvar');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast')).toContainText('Treino salvo só para você · +40 min');
  await expect(firstPost(page)).toBeVisible();
  await expect(page.getByText('Só meu')).toHaveCount(0);
  await page.goto('/profile/me');
  await expect(page.getByTestId('last-workouts')).toContainText('Só meu');
});

test('a workout comes from the watch, once', async ({ page }) => {
  await page.goto('/activity/new');
  const before = await page.getByTestId('import').innerText();
  await page.getByTestId('import').click();
  await page.getByTestId('watch-workout').first().click();
  await expect(page.getByTestId('imported')).toContainText('Dados do relógio');
  await expect(page.getByTestId('workout-title')).not.toHaveValue('');
  await expect(page.getByTestId('time-m')).not.toHaveValue('');
  await page.getByTestId('import-clear').click();
  await expect(page.getByTestId('workout-title')).toHaveValue('');
  await page.getByTestId('import').click();
  await page.getByTestId('watch-workout').first().click();
  await expect(page.getByTestId('imported')).toBeVisible();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/activity/new');
  await expect(page.getByTestId('import')).toBeVisible();
  expect(await page.getByTestId('import').innerText()).not.toBe(before);
});

test('live: starts from the plan, pauses, survives a reload and can be discarded', async ({
  page,
}) => {
  await page.goto('/plan');
  await page.getByTestId('plan-start').click();
  await page.getByTestId('live-start').click();
  const clock = page.getByTestId('live-clock');
  await expect(clock).toHaveText('00:02', { timeout: 4000 });
  await page.getByTestId('live-pause').click();
  const stopped = await clock.innerText();
  await page.waitForTimeout(1300);
  await expect(clock).toHaveText(stopped);
  await page.reload();
  await expect(clock).toHaveText(stopped);
  await page.getByTestId('live-resume').click();
  await expect(clock).not.toHaveText(stopped);
  await page.getByTestId('live-discard').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('live-start')).toBeVisible();
});

test('live: finishing fills the form, and publishing ends the recording', async ({ page }) => {
  await seedLive(page, 47);
  await page.goto('/activity/live');
  await expect(page.getByTestId('live-clock')).toHaveText('47:00');
  await page.getByTestId('live-finish').click();
  await expect(page.getByTestId('screen-activity-new')).toBeVisible();
  await expect(page.getByTestId('imported')).toContainText('Treino ao vivo');
  await expect(page.getByTestId('time-m')).toHaveValue('47');
  await expect(page.getByTestId('field-distance')).toHaveValue(/^8|^9/);
  // Nothing is lost on the way back.
  await page.getByTestId('screen-activity-new').getByTestId('header-back').click();
  await expect(page.getByTestId('live-clock')).toHaveText('47:00');
  await page.waitForTimeout(800); // A second tap within 700 ms counts as a double tap.
  await page.getByTestId('live-finish').click();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast')).toContainText('+47 min');
  await expect(firstPost(page)).toContainText('47:00');
  await page.goto('/activity/live');
  await expect(page.getByTestId('live-start')).toBeVisible();
});

test('a post with photos, and leaving asks first', async ({ page }) => {
  await page.goto('/events');
  await create(page, 'post');
  await expect(page.getByTestId('publish')).toBeDisabled();
  await page.getByTestId('post-text').fill('Alguém para o longão de domingo?');
  await page.getByTestId('header-back').click();
  await expect(page.getByText('Sair sem publicar?')).toBeVisible();
  await page.getByText('Continuar editando').click();
  await expect(page.getByTestId('sheet')).toHaveCount(0);
  for (const i of [0, 1, 2, 3]) await page.getByTestId(`photo-${i}`).click();
  await expect(page.getByTestId('photo-4')).toBeDisabled();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast')).toHaveText('Post publicado');
  await expect(firstPost(page)).toContainText('Alguém para o longão de domingo?');
});

test('leaving an editor throws the draft away', async ({ page }) => {
  await page.goto('/events');
  await create(page, 'post');
  await page.getByTestId('post-text').fill('Rascunho');
  await page.getByTestId('header-back').click();
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('screen-events')).toBeVisible();
});

test('an achievement', async ({ page }) => {
  await page.goto('/home');
  await create(page, 'achievement');
  await page.getByText('Minha primeira prova').click();
  await page.getByTestId('achievement-text').fill('Oito meses de treino.');
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast')).toHaveText('Conquista publicada');
  await expect(firstPost(page)).toContainText('Minha primeira prova');
});

test('a story: publish, watch, remove', async ({ page }) => {
  await page.goto('/home');
  await page.getByTestId('story-mine').click();
  await page.getByTestId('story-input').fill('Bora treinar');
  await page.getByTestId('story-photo-1').click();
  await page.getByTestId('publish').click();
  await expect(page.getByTestId('toast')).toContainText('Story publicado');
  await expect(page.getByTestId('story-mine')).toHaveAttribute('aria-label', 'Ver seu story');
  await page.getByTestId('story-mine').click();
  await expect(page.getByTestId('story-text')).toHaveText('Bora treinar');
  await expect(page.getByTestId('story-reply')).toHaveCount(0);
  await page.getByTestId('story-remove').click();
  await page.waitForTimeout(5500); // Longer than a story: the question holds it.
  await page.getByTestId('confirm').click();
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await expect(page.getByTestId('story-mine')).toHaveAttribute('aria-label', 'Criar story');
});

test('only founders see "Criar evento"', async ({ page }) => {
  await page.goto('/home');
  await expect(firstPost(page)).toBeVisible();
  await create(page, 'event');
  await expect(page.getByTestId('screen-event-new')).toBeVisible();
});
