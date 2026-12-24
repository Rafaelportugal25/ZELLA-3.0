import { expect, test } from './fixtures';

test('demo contract, actions that survive a reload, and reset', async ({ page }) => {
  await page.goto('/dev/data');
  const value = (id: string) => page.getByTestId(`data-${id}`);
  const initial = async () => {
    await expect(value('plan')).toHaveText('Free');
    await expect(value('recovery')).toHaveText('87%');
    await expect(value('streak')).toHaveText('12 dias');
    await expect(value('goal')).toHaveText('Desafio Híbrido Rio · 23 dias · 6 conexões');
    await expect(value('today')).toContainText('18:00 · confirmado');
    await expect(value('ranking')).toContainText('2º');
    await expect(value('challenge')).toContainText('78%');
    await expect(value('connections')).toHaveText('214');
    await expect(value('requests')).toHaveText('1');
    await expect(value('messages')).toHaveText('3');
    await expect(value('notifications')).toHaveText('5');
    await expect(value('stories')).toHaveText('6');
  };
  const changed = async () => {
    await expect(value('plan')).toHaveText('Pro');
    await expect(value('streak')).toHaveText('13 dias');
    await expect(value('today')).toContainText('check-in feito');
    await expect(value('ranking')).toContainText('1º');
    await expect(value('challenge')).toContainText('89%');
    await expect(value('connections')).toHaveText('215');
    await expect(value('requests')).toHaveText('0');
  };

  await initial();
  for (const action of ['checkin', 'accept', 'workout', 'pro']) {
    await page.getByTestId(`data-${action}`).click();
  }
  await changed();
  await page.reload();
  await changed();
  await page.getByTestId('data-restore').click();
  await initial();
});
