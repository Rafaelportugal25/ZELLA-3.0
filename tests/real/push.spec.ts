import { expect, test } from '@playwright/test';

import { person, rpc, value } from './bank';
import { signIn, sql } from './world';

/* The notices of the phone, through the function of the server, with a pretend service of Expo. */

interface Sent {
  to: string;
  title: string;
  body: string;
  data: { href: string };
  tag: string;
}
const expo = async <T>(path: string, body?: unknown): Promise<T> =>
  (
    await fetch(`http://127.0.0.1:12113/test/${path}`, {
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
    })
  ).json() as Promise<T>;
const token = (kind: string) =>
  `ExponentPushToken[${kind}${Math.random().toString(36).slice(2, 14).padEnd(12, 'x')}]`;
/** The night of Brazil does not hold the test, and the clock of each minute is not waited for. */
const ring = () => {
  sql(`update app.push_queue set send_at = now() - interval '1 second', claimed_at = null`);
  sql(`select app.call_function('push')`);
};
const settle = () => expect.poll(() => value(`select count(*) from app.push_queue`)).toBe('0');

test.beforeAll(() => {
  sql(
    `insert into app.settings values ('functions_url', '"http://kong:8000/functions/v1"') on conflict (key) do update set value = excluded.value;
     insert into app.settings values ('push_always', 'true') on conflict (key) do nothing`,
  );
});
test.beforeEach(async () => {
  sql(`delete from public.push_tokens; delete from app.push_queue`);
  await expo('reset', {});
});

// The other tests were made without the database calling anything.
test.afterAll(() => {
  sql(`delete from app.settings where key in ('functions_url', 'push_always')`);
});

test('a message rings once on each phone, without its text, and a phone that is gone is forgotten', async () => {
  const [ana, bia] = [await person('Ana'), await person('Bia')];
  await rpc(bia, 'request_connection', { person: ana.id }).catch(() => undefined);
  const [good, gone, late] = ['ok', 'gone', 'late'].map(token);
  for (const mine of [good, gone, late]) {
    await rpc(ana, 'register_push', { token: mine, platform: 'ios' });
  }
  const thread = value(`select gen_random_uuid()`);
  sql(`insert into public.threads (id, direct_key) values ('${thread}', '${thread}');
    insert into public.thread_members (thread_id, user_id, state, last_read_at) values
      ('${thread}', '${ana.id}', 'active', now() - interval '1 hour'), ('${thread}', '${bia.id}', 'active', now())`);
  sql(`delete from app.push_queue`);
  sql(
    `insert into public.messages (thread_id, author_id, text) values ('${thread}', '${bia.id}', 'Senha do cofre')`,
  );
  ring();
  await settle();
  const sent = await expo<Sent[]>('sent');
  expect(sent.map(({ to }) => to).sort()).toEqual([good, gone, late].sort());
  expect(sent[0]).toMatchObject({
    title: 'ZELLA',
    body: 'Bia Teste mandou uma mensagem',
    data: { href: `/messages/${thread}` },
  });
  expect(JSON.stringify(sent)).not.toContain('cofre');
  // The tag that the system of the phone sees does not say what it is about.
  expect(sent[0].tag).not.toContain(thread);
  const left = () =>
    value(`select string_agg(token, ',') from public.push_tokens where user_id = '${ana.id}'`);
  await expect.poll(left).not.toContain(gone);

  // Fifteen minutes later the service tells about the other one.
  sql(`update app.push_receipts set created_at = now() - interval '20 minutes';
    update public.push_tokens set updated_at = now() - interval '1 hour'`);
  sql(`select app.call_function('push')`);
  await expect.poll(left).toBe(good);
});

test('with the service down it waits and goes later', async () => {
  const [ana, bia] = [await person('Ana'), await person('Bia')];
  await rpc(ana, 'register_push', { token: token('ok'), platform: 'android' });
  await expo('reset', { isDown: true });
  await rpc(bia, 'request_connection', { person: ana.id });
  ring();
  await expect
    .poll(() => value(`select attempts || ' ' || (claimed_at is null) from app.push_queue`))
    .toBe('1 true');
  expect(await expo('sent')).toEqual([]);
  await expo('reset', {});
  ring();
  await settle();
  expect((await expo<Sent[]>('sent'))[0]).toMatchObject({
    body: 'Bia Teste quer se conectar com você',
    data: { href: '/people?tab=requests' },
  });
});

test('the browser says where notices work, and offers nothing that it cannot do', async ({
  page,
}) => {
  const ana = await person('Ana');
  await signIn(page, ana.email);
  await expect(page.getByTestId('screen-home')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByTestId('push-missing')).toContainText('só no celular');
  await expect(page.getByTestId('settings-push')).toHaveCount(0);
  await page.goto('/notifications');
  await expect(page.getByTestId('screen-notifications')).toBeVisible();
  await expect(page.getByTestId('push-card')).toHaveCount(0);
});
