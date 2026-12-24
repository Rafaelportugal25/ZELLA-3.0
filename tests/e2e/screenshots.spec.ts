import type { Page } from '@playwright/test';

import { test } from './fixtures';

// Visual check of each phase (APP.md, 14.5). Off by default: SHOTS=1 npm run e2e:only -- screenshots
test.skip(!process.env.SHOTS, 'set SHOTS=1 to write screenshots');
test.use({ deviceScaleFactor: 2 });

const DIR = 'screenshots/fase-1';

for (const theme of ['dark', 'light'] as const) {
  test(`phase 1, ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('zella.prefs', JSON.stringify({ state: { theme: value }, version: 1 }));
    }, theme);
    const shot = async (name: string) => {
      await page.waitForTimeout(1200);
      await page.screenshot({ path: `${DIR}/${theme}-${name}.png` });
    };
    for (const tab of ['home', 'events', 'communities', 'plan']) {
      await page.goto(`/${tab}`);
      await shot(tab);
    }
    await page.getByTestId('tab-create').click();
    await shot('create-sheet');
  });
}

test('phase 1, catalog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 5200 });
  await page.goto('/dev/ui');
  await page.waitForTimeout(1500);
  for (const theme of ['dark', 'light']) {
    await page.getByTestId(`panel-${theme}`).screenshot({ path: `${DIR}/catalog-${theme}.png` });
  }
});

test('phase 1, desktop frame', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/home');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${DIR}/desktop-frame.png` });
});

for (const theme of ['dark', 'light'] as const) {
  test(`phase 2, ${theme}`, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('zella.prefs', JSON.stringify({ state: { theme: value }, version: 1 }));
    }, theme);
    await page.setViewportSize({ width: 390, height: 1180 });
    await page.goto('/dev/data');
    await page.getByTestId('data-stories').waitFor();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/fase-2/${theme}-data.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/event/e_desafio_hibrido_rio');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: `screenshots/fase-2/${theme}-soon.png` });
  });
}

test.describe('phase 3', () => {
  test.use({ signedIn: false });
  for (const theme of ['dark', 'light'] as const) {
    test(`phase 3, ${theme}`, async ({ page }) => {
      await page.addInitScript((value) => {
        localStorage.setItem(
          'zella.prefs',
          JSON.stringify({ state: { theme: value }, version: 1 }),
        );
      }, theme);
      const shot = async (name: string, wait = 1100) => {
        await page.waitForTimeout(wait);
        await page.screenshot({ path: `screenshots/fase-3/${theme}-${name}.png` });
      };
      const next = () => page.getByTestId('step-next').filter({ visible: true }).click();
      await page.goto('/');
      await shot('1-welcome');
      await page.goto('/login');
      await shot('2-login');
      await page.goto('/signup');
      await page.getByTestId('signup-submit').click();
      await shot('3-signup-errors', 400);
      await page.getByTestId('signup-name').fill('Nina Prado');
      await page.getByTestId('signup-email').fill('nina@example.com');
      await page.getByTestId('signup-password').fill('segredo');
      await page.getByTestId('signup-terms').click();
      await page.getByTestId('signup-submit').click();
      await page.getByTestId('sport-hyrox').click();
      await page.getByTestId('sport-run').click();
      await shot('4-sports');
      await next();
      await page.getByTestId('level-intermediate').click();
      await shot('5-level');
      await next();
      await page.getByTestId('city-rj').click();
      await page.getByRole('button', { name: 'Ipanema' }).click();
      await page.getByRole('button', { name: 'Manhã cedo' }).click();
      await shot('6-place');
      await next();
      await page.getByTestId('goal-race').click();
      await page.getByTestId('race-e_desafio_hibrido_rio').click();
      await shot('7-goal');
      await next();
      await page.getByTestId('connect-garmin').click();
      await shot('8-devices', 1900);
      await next();
      await page.getByTestId('toggle-c_rio_hibrido').waitFor();
      await shot('9-people');
      await next();
      await page.getByTestId('celebration').waitFor();
      await shot('10-done', 550);
    });
  }
  test('phase 3, slides', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(7000);
    await page.screenshot({ path: 'screenshots/fase-3/dark-1b-welcome.png' });
    await page.waitForTimeout(4700);
    await page.screenshot({ path: 'screenshots/fase-3/dark-1c-welcome.png' });
  });
  test('phase 3, catalog', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 1500 });
    await page.goto('/');
    await page.getByTestId('welcome-demo').click();
    await page.goto('/dev/ui');
    await page.getByText('Avatares e imagens').first().scrollIntoViewIfNeeded();
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'screenshots/tmp/catalog-3.png' });
  });
});

for (const theme of ['dark', 'light'] as const) {
  const dir = `screenshots/fase-4/${theme}`;
  const start = async (page: Page) => {
    await page.addInitScript((value) => {
      localStorage.setItem('zella.prefs', JSON.stringify({ state: { theme: value }, version: 1 }));
    }, theme);
  };
  const shot = async (page: Page, name: string, wait = 1100) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `${dir}-${name}.png` });
  };

  test(`phase 4, home, ${theme}`, async ({ page }) => {
    await start(page);
    await page.goto('/home');
    await page.getByTestId('day-race').waitFor();
    await shot(page, '1-home', 1600);
    await page.mouse.move(195, 500);
    await page.mouse.wheel(0, 560);
    await shot(page, '2-feed');
    for (const [i, name] of ['3-feed', '4-feed', '5-feed', '6-feed'].entries()) {
      await page.mouse.wheel(0, 640 + i);
      await shot(page, name, 700);
    }
    await page.goto('/home');
    await page.getByTestId('segment-pulse').click();
    await page.getByTestId('pulse').waitFor();
    await page.getByTestId('pulse').evaluate((el) => el.scrollIntoView());
    await page.mouse.wheel(0, -110);
    await shot(page, '7-pulse');
    await page.mouse.wheel(0, 640);
    await shot(page, '8-pulse');
    await page
      .getByTestId(/^news-/)
      .first()
      .click();
    await shot(page, '9-article');
  });

  test(`phase 4, details, ${theme}`, async ({ page }) => {
    await start(page);
    await page.goto('/post/p_gabriel_pr_10k');
    await page
      .getByTestId(/^comment-row/)
      .first()
      .waitFor();
    await shot(page, '10-post');
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 500);
    await shot(page, '11-comments');
    await page.goto('/activity/a_gabriel_pr_10k');
    await page.getByTestId('activity-metrics').waitFor();
    await shot(page, '12-activity');
    for (const name of ['13-activity', '14-activity', '15-activity']) {
      await page.mouse.wheel(0, 680);
      await shot(page, name, 600);
    }
    await page.goto('/story/u_juliana');
    await page.getByTestId('story-author').waitFor();
    await shot(page, '16-story', 1800);
  });
}

test('phase 4, catalog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 7600 });
  await page.goto('/dev/ui');
  await page.waitForTimeout(1500);
  for (const theme of ['dark', 'light']) {
    await page
      .getByTestId(`panel-${theme}`)
      .screenshot({ path: `screenshots/fase-4/catalog-${theme}.png` });
  }
});

for (const theme of ['dark', 'light'] as const) {
  const start = async (page: Page, minutes?: number) => {
    await page.addInitScript(
      ({ value, counted }) => {
        const save = (key: string, state: object) =>
          localStorage.setItem(`zella.${key}`, JSON.stringify({ state, version: 1 }));
        save('prefs', { theme: value });
        if (!counted || localStorage.getItem('zella.live')) return;
        const now = Date.now();
        save('live', {
          session: {
            sport: 'run',
            title: 'Longão',
            seed: 'shot',
            startedAt: new Date(now - counted).toISOString(),
            countedMs: counted,
            runningSince: now,
          },
        });
      },
      { value: theme, counted: minutes && minutes * 60_000 + 12_000 },
    );
  };
  const shot = async (page: Page, name: string, wait = 1100, phase = 5) => {
    await page.waitForTimeout(wait);
    await page.screenshot({ path: `screenshots/fase-${phase}/${theme}-${name}.png` });
  };

  test(`phase 5, workout, ${theme}`, async ({ page }) => {
    await start(page);
    await page.goto('/home');
    await page.getByTestId('day-start').waitFor();
    await page.getByTestId('tab-create').click();
    await shot(page, '1-sheet');
    await page.getByTestId('create-workout').click();
    await page.getByTestId('import').waitFor();
    await shot(page, '2-workout');
    await page.getByTestId('import').click();
    await shot(page, '3-import');
    await page.getByTestId('watch-workout').nth(1).click();
    await page.getByTestId('imported').waitFor();
    await page.getByTestId('photo-0').click();
    await page.getByTestId('photo-1').click();
    await page.evaluate(() => scrollTo(0, 0));
    await page.getByTestId('imported').scrollIntoViewIfNeeded();
    await shot(page, '4-filled');
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 900);
    await shot(page, '5-filled');
    await page.getByTestId('publish').click();
    await page.getByTestId('toast').waitFor();
    await shot(page, '6-published', 900);
    await page.mouse.move(195, 400);
    await page.mouse.wheel(0, 900);
    await shot(page, '7-feed', 3500);
  });

  test(`phase 6, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const wheel = async (y: number) => {
      await page.mouse.move(195, 400);
      await page.mouse.wheel(0, y);
    };
    await start(page);
    await page.goto('/events');
    await page.getByTestId('featured-e_meia_orla').waitFor();
    await shot(page, '1-events', 1100, 6);
    await wheel(620);
    await shot(page, '2-list', 1100, 6);
    await page.getByTestId('events-filters').click();
    await shot(page, '3-filters', 1100, 6);
    await page.goto('/event/e_meia_orla');
    await page.getByTestId('event-go').waitFor();
    await shot(page, '4-event', 1100, 6);
    await wheel(640);
    await shot(page, '5-event', 1100, 6);
    await wheel(620);
    await shot(page, '6-event', 1100, 6);
    await page.getByTestId('event-go').click();
    await page.getByTestId('event-register').click();
    await shot(page, '7-register', 3500, 6);
    await page.getByTestId('register-confirm').click();
    await page.getByTestId('event-state').waitFor();
    await page.waitForTimeout(600);
    await wheel(-3000);
    await shot(page, '13-registered', 4500, 6);
    await page.getByTestId('event-people').click();
    await page
      .getByTestId(/^person-/)
      .first()
      .waitFor();
    await shot(page, '14-people', 1100, 6);
    await page.goto('/profile/me');
    await page.getByTestId('next-events').waitFor();
    await shot(page, '15-profile', 1100, 6);
    await page.goto('/event/e_simulado_box_barra/checkin');
    await page.getByTestId('checkin-confirm').waitFor();
    await shot(page, '8-checkin', 1100, 6);
    await page.getByTestId('checkin-confirm').click();
    await page.getByTestId('checkin-success').waitFor();
    await shot(page, '9-success', 500, 6);
    await page.goto('/agenda');
    await page.getByTestId('agenda-title').waitFor();
    await shot(page, '10-agenda', 1100, 6);
    await wheel(500);
    await shot(page, '11-agenda', 1100, 6);
    await page.goto('/event/new');
    await page.getByTestId('event-title').waitFor();
    await shot(page, '12-new', 1100, 6);
  });

  test(`phase 7, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const save = (name: string, wait = 1100) => shot(page, name, wait, 7);
    const wheel = async (y: number) => {
      await page.mouse.move(195, 400);
      await page.mouse.wheel(0, y);
    };
    await start(page);
    await page.goto('/people');
    await page.getByTestId('partner').waitFor();
    await save('1-people');
    await page.getByTestId('people-filters').click();
    await save('2-filters');
    await page.getByTestId('sheet-close').click();
    await page.getByTestId('segment-requests').click();
    await page.getByTestId('accept-u_lucas').waitFor();
    await save('3-requests');
    await page.getByTestId('accept-u_lucas').click();
    await save('4-accepted', 700);
    await page.getByTestId('segment-network').click();
    await page.getByTestId('network-count').waitFor();
    await save('5-network', 3000);
    await page.goto('/messages');
    await page.getByTestId('thread-t_juliana').waitFor();
    await save('6-inbox');
    await page.getByTestId('thread-t_juliana').click();
    await page.getByTestId('attach').click();
    await page.getByTestId('segment-event').click();
    await page.getByTestId('attach-e_desafio_hibrido_rio').waitFor();
    await save('7-attach');
    await page.getByTestId('attach-e_desafio_hibrido_rio').click();
    await page.getByTestId('typing').waitFor();
    await save('8-typing', 300);
    await page.getByTestId('screen-thread').getByText('Bora! Te vejo lá 🙌').waitFor();
    await save('9-chat', 900);
    await page.goto('/messages/t_rio_hibrido');
    await page.getByTestId('bubble-msg_t_rio_hibrido_1').click();
    await save('10-group');
    await page.goto('/event/e_meia_orla');
    await page.getByTestId('event-share').click();
    await page.getByTestId('send-u_juliana').waitFor();
    await save('11-share');
    await page.goto('/home');
    await page.getByTestId('day-start').waitFor();
    await save('12-home');
    for (let i = 0; i < 8 && !(await page.getByTestId('maybe-know').isVisible()); i++) {
      await wheel(700);
      await page.waitForTimeout(400);
    }
    await page.getByTestId('maybe-know').scrollIntoViewIfNeeded();
    await wheel(160);
    await save('13-feed');
  });

  test(`phase 8, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const save = (name: string, wait = 1000) => shot(page, name, wait, 8);
    const chip = (id: string) =>
      page.getByTestId('screen-community').getByTestId(`chip-${id}`).click();
    await start(page);
    await page.goto('/communities');
    await page.getByTestId('challenge-ch_100km_outubro').waitFor();
    await save('1-mine');
    await page.getByTestId('segment-discover').click();
    await page.getByTestId('community-c_orla_runners').waitFor();
    await save('2-discover');
    await page.getByTestId('segment-ranking').click();
    await page.getByTestId('my-place').waitFor();
    await save('3-ranking');
    await page.getByTestId('how-points').click();
    await save('4-how');
    await page.goto('/community/c_rio_hibrido');
    await page
      .getByTestId(/^post-/)
      .first()
      .waitFor();
    await save('5-community');
    await chip('ranking');
    await page.getByTestId('leader-u_gabriel').waitFor();
    await save('6-internal');
    await chip('members');
    await save('7-members');
    await page.goto('/community/c_orla_runners');
    await page.getByTestId('chip-about').click();
    await save('8-about');
    await page.goto('/challenge/ch_100km_outubro');
    await page.getByTestId('challenge-progress').waitFor();
    await save('9-challenge');
    await page.getByTestId('challenge-register').click();
    await page.getByTestId('chip-run').click();
    await page.getByTestId('time-h').fill('2');
    await page.getByTestId('field-distance').fill('23');
    await page.getByTestId('publish').click();
    await page.getByTestId('challenge-success').waitFor();
    await save('10-achievement', 5000);
    await page.goto('/community/new');
    await page.getByTestId('community-title').fill('Corrida da Praça');
    await save('11-new-community');
    await page.goto('/challenge/new');
    await page.getByTestId('challenge-goal').waitFor();
    await save('12-new-challenge');
    await page.goto('/community/c_rio_hibrido');
    await chip('challenges');
    await page.getByTestId('challenge-ch_100km_outubro').waitFor();
    await save('13-challenges');
    await page.goto('/community/c_society_quinta');
    await page.getByTestId('community-locked').waitFor();
    await save('14-private');
  });

  test(`phase 9, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const save = (name: string, wait = 1000) => shot(page, name, wait, 9);
    const recovery = async (value: string) => {
      await page.goto('/dev/data');
      await page.getByTestId(`data-recovery-${value}`).click();
    };
    const bottom = async (id: string) => {
      await page.getByTestId(id).scrollIntoViewIfNeeded();
      await page.mouse.move(195, 500);
      await page.mouse.wheel(0, 900);
    };
    await start(page);
    await page.goto('/plan');
    await page.getByTestId('plan-pro').waitFor();
    await save('1-free');
    await bottom('plan-pro');
    await save('2-free-gate');
    await page.goto('/coach');
    await page.getByTestId('coach-locked').waitFor();
    await save('3-coach-free');
    await page.goto('/dev/data');
    await page.getByTestId('data-plan').waitFor();
    await page.getByTestId('data-pro').click();
    await page.goto('/plan');
    await page.getByTestId('plan-adjustment').waitFor();
    await bottom('plan-adjustment');
    await save('4-kept');
    await recovery('28');
    await page.goto('/plan');
    await page.getByTestId('plan-adjustment').waitFor();
    await save('5-low');
    await bottom('plan-adjustment');
    await save('6-low-why');
    await recovery('reset');
    await page.goto('/plan');
    await page.getByTestId('segment-week').click();
    await page.getByTestId('plan-load').waitFor();
    await save('7-week', 1500);
    await bottom('plan-days');
    await save('8-days');
    await page.goto('/plan');
    await page.getByTestId('segment-month').click();
    await page.getByTestId('plan-workout').waitFor();
    await save('9-month');
    await page.goto('/plan');
    await page.getByTestId('segment-recovery').click();
    await page.getByTestId('metric-hrv').waitFor();
    await save('10-recovery', 1500);
    await bottom('plan-advice');
    await save('11-trend');
    await page.goto('/coach');
    await page.getByTestId('coach-suggestion-0').click();
    await page.getByText('Calculando carga').waitFor();
    await save('12-thinking', 200);
    await page.getByTestId('coach-apply').waitFor();
    await save('13-change');
    await page.getByTestId('coach-apply').click();
    await page.getByTestId('coach-undo').waitFor();
    await save('14-applied');
    await page.goto('/home');
    await page.getByTestId('day-workout').waitFor();
    await save('15-home');
  });

  test(`phase 10, profile, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const save = (name: string, wait = 1000) => shot(page, name, wait, 10);
    const down = async (id: string, by = 700) => {
      await page.getByTestId(id).scrollIntoViewIfNeeded();
      await page.mouse.move(195, 500);
      await page.mouse.wheel(0, by);
    };
    await start(page);
    await page.goto('/profile/me');
    await page.getByTestId('post-grid').waitFor();
    await save('1-profile');
    await down('profile-health', 520);
    await save('2-activity');
    for (const [name, id] of [
      ['3-resume', 'resume'],
      ['4-records', 'records'],
      ['5-medals', 'medals'],
      ['6-recommendations', 'recommendations'],
    ]) {
      await page.goto(`/profile/me?tab=${id}`);
      await page.getByTestId(`profile-${id}`).waitFor();
      await down(`chip-${id}`, 420);
      await save(name);
    }
    await page.goto('/profile/u_camila');
    await page.getByTestId('post-grid').waitFor();
    await save('7-other');
    await page.goto('/profile/edit');
    await page.getByTestId('photo-1').click();
    await page.getByTestId('cover-1').click();
    await save('8-edit');
    await down('see-records-private', 600);
    await save('9-visibility');
    await page.getByTestId('publish').click();
    await page.getByText('Perfil atualizado').waitFor();
    await page.goto('/profile/me');
    await page.getByTestId('post-grid').waitFor();
    await save('10-cover');
    await page.goto('/profile/card');
    await page.getByTestId('athlete-card').waitFor();
    await save('11-card');
    await page.goto('/xp');
    await page.getByTestId('xp-level').waitFor();
    await save('12-xp', 1500);
  });

  test(`phase 10, pro, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const save = (name: string, wait = 1000) => shot(page, name, wait, 10);
    const show = (id: string) =>
      page.getByTestId(id).evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await start(page);
    await page.goto('/insights');
    await page.getByTestId('insights-week').waitFor();
    await save('13-insights', 1500);
    await page.getByTestId('segment-month').click();
    await page.getByTestId('insights-month').waitFor();
    await show('insight-best');
    await save('14-month');
    await show('insight-posts');
    await save('15-year-card');
    await show('insight-advanced_insights');
    await save('16-locked');
    await page.goto('/devices');
    await page.getByTestId('devices-recovery').waitFor();
    await page.getByTestId('connect-garmin').click();
    await page.getByText('Importando os últimos 90 dias').waitFor();
    await save('17-devices', 700);
    await page.goto('/pro?from=goal_race');
    await page.getByTestId('pro-trial').waitFor();
    await save('18-paywall');
    await show('cycle-monthly');
    await save('19-price');
    await page.getByTestId('pro-trial').click();
    await page.getByTestId('pro-confirm').waitFor();
    await save('20-sheet');
    await page.getByTestId('pro-confirm').click();
    await page.getByTestId('pro-active').waitFor();
    await save('21-subscribed', 900);
    await page.goto('/insights');
    await page.getByTestId('insight-evolution').waitFor();
    await show('insight-advanced_insights');
    await save('22-trends');
    await show('insight-compare_athletes');
    await save('23-peers');
    await page.goto('/home');
    await page.getByTestId('day-recovery').waitFor();
    await save('24-home-pro');
  });

  test(`phase 11, finishing, ${theme}`, async ({ page }) => {
    test.setTimeout(60_000);
    const save = (name: string, wait = 1000) => shot(page, name, wait, 11);
    const show = (id: string) =>
      page.getByTestId(id).evaluate((node) => node.scrollIntoView({ block: 'center' }));
    await start(page);
    await page.goto('/notifications');
    await page.getByTestId('notifications-week').waitFor();
    await save('1-notifications');
    await page.getByTestId('accept-u_lucas').click();
    await page.getByText('Agora vocês estão conectados.').waitFor();
    await save('2-accepted', 500);
    await page.goto('/search');
    await page.getByTestId('idea-Corrida').waitFor();
    await save('3-search');
    await page.getByTestId('search-field').fill('barra');
    for (const tab of ['people', 'communities', 'events', 'posts']) {
      await page.getByTestId(`segment-${tab}`).click();
      await page.getByTestId(`results-${tab}`).waitFor();
      await save(`4-${tab}`, 600);
    }
    await page.getByTestId('search-field').fill('zzzz');
    await page.getByTestId('search-clear').waitFor();
    await save('5-nothing', 500);
    await page.goto('/settings');
    await page.getByTestId('settings-pro').waitFor();
    await save('6-settings');
    await show('notice-community');
    await save('7-notices', 500);
    await show('sign-out');
    await save('8-about', 500);
    await page.getByTestId('restore-demo').click();
    await save('9-restore', 700);
    await page.goto('/settings/privacy');
    await page.getByTestId('see-records-private').waitFor();
    await save('10-privacy');
  });

  test(`phase 5, live, ${theme}`, async ({ page }) => {
    await start(page);
    await page.goto('/activity/live');
    await page.getByTestId('chip-run').waitFor();
    await shot(page, '8-ready');
  });

  test(`phase 5, recording, ${theme}`, async ({ page }) => {
    await start(page, 47);
    await page.goto('/activity/live');
    await shot(page, '9-live');
    await page.getByTestId('live-pause').click();
    await shot(page, '10-paused');
  });

  test(`phase 5, long recording, ${theme}`, async ({ page }) => {
    await start(page, 754);
    await page.goto('/activity/live');
    await shot(page, '11-long');
  });

  test(`phase 5, posts, ${theme}`, async ({ page }) => {
    await start(page);
    await page.goto('/post/new');
    await page.getByTestId('post-text').fill('Alguém para o longão de domingo? Saio às 6h.');
    await page.getByTestId('photo-1').click();
    await shot(page, '12-post');
    await page.goto('/achievement/new');
    await page.getByText('Minha primeira prova').click();
    await shot(page, '13-achievement');
    await page.goto('/story/new');
    await page.getByTestId('story-input').fill('Bora, que hoje tem tiro');
    await shot(page, '14-story');
    await page.getByTestId('story-photo-2').click();
    await shot(page, '15-story');
    await page.getByTestId('publish').click();
    await page.getByTestId('toast').waitFor();
    await shot(page, '16-home');
    await page.getByTestId('story-mine').click();
    await shot(page, '17-mine');
    await page.goto('/profile/me');
    await page.getByTestId('last-workouts').waitFor();
    await shot(page, '18-profile');
  });
}

test('phase 5, catalog', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 7900 });
  await page.goto('/dev/ui');
  await page.waitForTimeout(1500);
  for (const theme of ['dark', 'light']) {
    await page
      .getByTestId(`panel-${theme}`)
      .screenshot({ path: `screenshots/fase-5/catalog-${theme}.png` });
  }
});
