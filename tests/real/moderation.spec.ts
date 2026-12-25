import { createHmac } from 'node:crypto';

import { expect, test, type Page } from '@playwright/test';

import { newPerson, sql } from './world';

test.describe.configure({ mode: 'serial', timeout: 120_000 });

/** What an authenticator app shows for this key. */
function codeFor(secret: string, now = Date.now()) {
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
const myId = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('zella.session')!).state.userId as string);
const shot = (page: Page, name: string) =>
  process.env.SHOTS
    ? page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true })
    : undefined;

test('report, remove, appeal and answer', async ({ page: team, browser }) => {
  const author = await browser.newPage();
  const reader = await browser.newPage();
  await newPerson(author, 'Rita Moura');
  await newPerson(reader, 'Teo Pires');
  await newPerson(team, 'Nina Faria');

  // Nobody else sees more than a closed door.
  await team.goto('/admin');
  await expect(team.getByText('Só para a equipe')).toBeVisible();
  sql(`insert into app.staff values ('${await myId(team)}', 'moderator')`);

  await author.goto('/post/new');
  await author.getByTestId('post-text').fill('Compre seguidores baratos');
  await author.getByTestId('publish').click();
  await expect(author.getByTestId('screen-home')).toBeVisible();
  await reader.goto(`/profile/${await myId(author)}`);
  await reader
    .getByTestId('profile-tab-posts')
    .click({ timeout: 3000 })
    .catch(() => undefined);
  const id = sql(
    `select id from public.posts where text = 'Compre seguidores baratos' order by created_at desc limit 1`,
  ).match(/[0-9a-f]{8}-[0-9a-f-]{27}/)![0];
  await reader.goto(`/post/${id}`);
  await reader.getByTestId(`more-${id}`).click();
  await reader.getByTestId('menu-report').click();
  await reader.getByTestId('report-send').click();
  await expect(reader.getByText('Denúncia enviada. Vamos analisar.')).toBeVisible();

  // The second factor, created and then asked.
  await team.goto('/settings');
  await team.getByTestId('settings-admin').click();
  await team.getByTestId('factor-start').click();
  const secret = await team.getByTestId('factor-secret').innerText();
  await shot(team, 'admin-factor');
  await team.getByTestId('factor-code').fill('000000');
  await team.getByTestId('factor-confirm').click();
  await expect(team.getByText('Código errado ou vencido')).toBeVisible();
  await team.getByTestId('factor-code').fill(codeFor(secret));
  await team.getByTestId('factor-confirm').click();
  const card = team.getByTestId(`reported-${id}`);
  await expect(card).toContainText('Compre seguidores baratos');
  await expect(card).not.toContainText('Teo');
  await shot(team, 'admin-queue');

  await team.getByTestId(`decide-${id}`).click();
  await team.getByTestId('action-remove').click();
  await expect(team.getByTestId('decide-save')).toBeDisabled();
  await team.getByTestId('decide-note').fill('Propaganda');
  await shot(team, 'admin-decide');
  await team.getByTestId('decide-save').click();
  await expect(team.getByText('Decisão registrada')).toBeVisible();
  await expect(card).toHaveCount(0);
  await reader.goto(`/post/${id}`);
  await expect(reader.getByText('Post')).toBeVisible();

  // The author reads why, and answers.
  await author.goto('/notifications');
  await author.getByText('saiu do ar por não seguir as regras').click();
  await expect(author.getByText('Motivo: Propaganda')).toBeVisible();
  await shot(author, 'decisions');
  await author.getByTestId('decision-appeal').click();
  await author.getByTestId('appeal-text').fill('Era uma brincadeira com um amigo');
  await author.getByTestId('appeal-send').click();
  await expect(author.getByText('Contestação em análise')).toBeVisible();

  await team.getByRole('tab', { name: 'Pedidos' }).click();
  await expect(team.getByText('Era uma brincadeira com um amigo')).toBeVisible();
  await shot(team, 'admin-appeals');
  await team.getByTestId('appeal-answer').fill('Tudo certo, voltou ao ar');
  await team.getByTestId('appeal-accept').click();
  await expect(team.getByText('Resposta enviada')).toBeVisible();
  await reader.goto(`/post/${id}`);
  await expect(reader.getByText('Compre seguidores baratos').first()).toBeVisible();
  await author.reload();
  await expect(author.getByText('Tudo certo, voltou ao ar')).toBeVisible();

  // News only exist when the team writes them.
  await team.getByRole('tab', { name: 'Notícias' }).click();
  await team.getByTestId('news-title').fill('Inscrições da maratona abertas');
  await team.getByTestId('news-summary').fill('A organização abriu as inscrições nesta semana.');
  await team.getByTestId('news-source').fill('Site da prova');
  await team.getByTestId('news-url').fill('https://example.com/maratona');
  await team.getByTestId('news-publish').click();
  await expect(team.getByText('Notícia publicada')).toBeVisible();
  await expect(team.getByText('Site da prova')).toBeVisible();
  await shot(team, 'admin-news');
  await team.locator('[data-testid^="news-remove-"]').first().click();
  await team.getByTestId('confirm').click();
  await expect(team.getByText('Notícia fora do ar')).toBeVisible();
  await team.getByRole('tab', { name: 'Histórico' }).click();
  await expect(team.getByText('Tirou do ar · Rita Moura').first()).toBeVisible();
  await shot(team, 'admin-log');
  await author.close();
  await reader.close();
});
