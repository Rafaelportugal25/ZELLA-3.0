import { expect, test } from '@playwright/test';

import { newPerson, listenForErrors } from './world';

/** Every screen, with an account that was just born: nothing breaks and nothing is invented. */
const SCREENS = [
  '/home',
  '/events',
  '/communities',
  '/plan',
  '/story/new',
  '/post/new',
  '/achievement/new',
  '/activity/new',
  '/activity/live',
  '/event/new',
  '/agenda',
  '/community/new',
  '/challenge/new',
  '/people',
  '/messages',
  '/profile/me',
  '/profile/edit',
  '/profile/card',
  '/xp',
  '/insights',
  '/coach',
  '/devices',
  '/pro',
  '/sell',
  '/notifications',
  '/search',
  '/settings',
  '/settings/privacy',
  '/settings/blocked',
  '/saved',
  '/decisions',
  '/admin',
  '/settings/email',
  '/settings/password',
  '/settings/delete',
  '/settings/export',
  '/settings/factor',
  '/settings/credits',
];
const INVENTED =
  /simulad|demonstra|fictíci|Gabriel Alves|Juliana Castro|Algo deu errado|NaN|undefined/i;

test('every screen with an empty account', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = listenForErrors(page);
  await newPerson(page, 'Vera Nunes');
  const problems: string[] = [];
  for (const path of SCREENS) {
    await page.goto(path);
    await page.locator('[data-testid^="screen-"]').first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(400);
    const text = await page.locator('body').innerText();
    const found = INVENTED.exec(text);
    if (found)
      problems.push(`${path}: "${text.slice(Math.max(0, found.index - 60), found.index + 40)}"`);
    if (process.env.SHOTS)
      await page.screenshot({ path: `${process.env.SHOTS}/empty${path.replaceAll('/', '-')}.png` });
    if (errors.length > 0) problems.push(`${path}: ${errors.splice(0).join(' | ').slice(0, 400)}`);
  }
  expect(problems).toEqual([]);
});
