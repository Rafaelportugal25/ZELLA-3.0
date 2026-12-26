import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { expect, test, type Page } from '@playwright/test';

import { value } from './bank';
import { newPerson, sql } from './world';

/* Whoop and Oura, through the function of the server, with pretend makers. */

test.use({
  // The address that the functions of the server use for this computer.
  launchOptions: { args: ['--host-resolver-rules=MAP host.docker.internal 127.0.0.1'] },
});

const makers = async (more?: object) =>
  (
    await fetch(`http://127.0.0.1:12114/test/${more ? 'set' : 'state'}`, {
      method: more ? 'POST' : 'GET',
      body: more && JSON.stringify(more),
    })
  ).json() as Promise<{ renewed: number; revoked: string[] }>;
const work = () => sql(`select app.call_function('wearables')`);
const connect = async (page: Page, id: string) => {
  await page.getByTestId(`connect-${id}`).click();
  await page.getByRole('button', { name: 'Autorizar e conectar' }).click();
};

test.beforeAll(() => {
  sql(
    `insert into app.settings values ('functions_url', '"http://kong:8000/functions/v1"') on conflict (key) do update set value = excluded.value`,
  );
});
test.beforeEach(async () => {
  sql(
    `delete from health.device_connections; delete from health.health_days; delete from health.revocations`,
  );
  await makers({});
});
test.afterAll(() => {
  sql(`delete from app.settings where key = 'functions_url'`);
});

test('a Whoop connects, tells the recovery, and leaves nothing behind when it goes', async ({
  page,
}) => {
  await newPerson(page, 'Ana Whoop');
  await page.goto('/devices');
  // What does not work here says why, instead of a button that fails.
  await expect(page.getByTestId('device-apple_health')).toContainText('Só no app do celular');
  await expect(page.getByTestId('device-garmin')).toContainText('Em breve');
  await expect(page.getByTestId('connect-garmin')).toHaveCount(0);

  await connect(page, 'whoop');
  await expect(page.getByTestId('device-whoop')).toContainText('Sincronizado', { timeout: 30_000 });
  expect(page.url()).not.toContain('watch_code');
  await expect(page.getByTestId('devices-recovery')).toContainText('40');
  // The first key was old: it was renewed once.
  expect((await makers()).renewed).toBe(1);
  // Nobody that reads the table finds a key.
  const sealed = value(
    `select position('old-'::bytea in access_token) + position('new-'::bytea in access_token) > 0 from health.device_tokens`,
  );
  expect(sealed).toBe('f');
  expect(value(`select count(*) from health.health_days where source = 'whoop'`)).toBe('3');

  await page.getByTestId('devices-plan').click();
  await page.goto('/plan?view=recovery');
  await expect(page.getByTestId('metric-hrv')).toContainText('82');
  await expect(page.getByTestId('metric-sleepHours')).toContainText('7,5');
  await expect(page.getByTestId('metric-strain')).toContainText('12,4');

  await page.goto('/devices');
  await page.getByTestId('disconnect-whoop').click();
  await page.getByRole('button', { name: 'Desconectar', exact: true }).last().click();
  await expect(page.getByTestId('connect-whoop')).toBeVisible();
  await expect(page.getByTestId('devices-recovery')).toHaveCount(0);
  expect(value(`select count(*) from health.health_days where source = 'whoop'`)).toBe('0');
  work();
  await expect.poll(async () => (await makers()).revoked).toEqual(['whoop']);
  await expect.poll(() => value(`select count(*) from health.revocations`)).toBe('0');
});

test('an Oura that says no, then yes, then stops accepting the key', async ({ page }) => {
  await newPerson(page, 'Bia Oura');
  await makers({ refuse: true });
  await page.goto('/devices');
  await connect(page, 'oura');
  await expect(page.getByText('A conexão não foi autorizada')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('connect-oura')).toBeVisible();

  await makers({});
  await connect(page, 'oura');
  await expect(page.getByTestId('devices-recovery')).toContainText('77', { timeout: 30_000 });
  // It has no strain to tell, so there is no box for it.
  await page.goto('/plan?view=recovery');
  await expect(page.getByTestId('metric-restingHr')).toContainText('51');
  await expect(page.getByTestId('metric-strain')).toHaveCount(0);

  await makers({ isDead: true });
  sql(
    `update health.device_tokens set expires_at = now(); update health.device_connections set next_sync_at = now(), claimed_until = null`,
  );
  work();
  await expect.poll(() => value(`select is_broken from health.device_connections`)).toBe('t');
  await page.goto('/devices');
  await expect(page.getByTestId('device-oura')).toContainText('A conexão caiu');
  await makers({});
  await connect(page, 'oura');
  await expect(page.getByTestId('device-oura')).toContainText('Sincronizado', { timeout: 30_000 });
});

test('a link that someone else began gives nothing', async ({ page, browser }) => {
  await newPerson(page, 'Caio Isca');
  // Caio stops right before the maker, and sends the address to Duda.
  let address = '';
  await page.route('**/oauth/oauth2/auth**', (route) => {
    address = route.request().url();
    return route.fulfill({ body: 'maker' });
  });
  await page.goto('/devices');
  await connect(page, 'whoop');
  await expect.poll(() => address).toContain('state=');

  const other = await browser.newContext();
  const duda = await other.newPage();
  await newPerson(duda, 'Duda Alvo');
  await duda.goto(address);
  await expect(duda.getByText('Este link não vale mais')).toBeVisible({ timeout: 20_000 });
  expect(value(`select count(*) from health.device_connections`)).toBe('0');
  await other.close();
});

test('disconnecting in the middle of a reading leaves no day behind', async ({ page }) => {
  await newPerson(page, 'Eva Corrida');
  await page.goto('/devices');
  await connect(page, 'whoop');
  await expect(page.getByTestId('devices-recovery')).toBeVisible({ timeout: 30_000 });
  // A reading that takes three seconds to end, and the person who leaves meanwhile.
  const reading = promisify(execFile)('docker', [
    ...['exec', 'supabase_db_zella', 'psql', '-U', 'postgres', '-c'],
    `begin; select app.save_health(user_id, 'whoop', current_date - 5, jsonb_build_array(jsonb_build_object('day', current_date - 1, 'recovery', 50)))
     from health.device_connections; select pg_sleep(3); commit;`,
  ]);
  await expect
    .poll(() =>
      value(
        `select count(*) from pg_stat_activity where query like '%pg_sleep(3)%' and pid <> pg_backend_pid()`,
      ),
    )
    .toBe('1');
  await page.getByTestId('disconnect-whoop').click();
  await page.getByRole('button', { name: 'Desconectar', exact: true }).last().click();
  await expect(page.getByTestId('connect-whoop')).toBeVisible();
  await reading;
  expect(value(`select count(*) from health.health_days`)).toBe('0');
});
