import { DEMO_IDS, routes } from '../../src/config/routes';
import { test } from './fixtures';

// Pictures of every screen in both themes, to look at before saying a screen is done.
// Off by default: `npm run shots`. ONLY=home,plan limits the screens; TALL=1900 shows more of each.
test.skip(!process.env.SHOTS, 'set SHOTS=1 to write pictures');

const DIR = '/tmp/screens';
const only = process.env.ONLY?.split(',');
const height = Number(process.env.TALL ?? 844);
const scale = Number(process.env.SCALE ?? 1);
const extra = [
  { path: '/home#feed', screen: 'home-feed' },
  { path: `/story/${DEMO_IDS.ricardo}`, screen: 'story-2' },
];

test.use({ viewport: { width: 390, height }, deviceScaleFactor: scale });

for (const theme of ['dark', 'light'] as const) {
  for (const [i, { path, screen }] of [...routes, ...extra].entries()) {
    if (only && !only.includes(screen)) continue;
    test(`${theme} ${path}`, async ({ page }) => {
      await page.addInitScript((value) => {
        localStorage.setItem(
          'zella.prefs',
          JSON.stringify({ state: { theme: value }, version: 1 }),
        );
      }, theme);
      await page.goto(path);
      await page.waitForTimeout(1600);
      await page.screenshot({
        path: `${DIR}/${theme}/${String(i + 1).padStart(2, '0')}-${screen}.png`,
      });
    });
  }
}
