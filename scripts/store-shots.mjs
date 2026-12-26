// The pictures of the stores, from the demo: npm run build:web && npm run store:shots
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';

import { chromium } from '@playwright/test';

/** Nothing simulated, no brand, and no face that could be recognized (docs/lojas.md). */
const SCREENS = [
  ['1-plano', '/plan?view=week'],
  ['2-recuperacao', '/plan?view=recovery'],
  ['3-eventos', '/events'],
  ['4-evolucao', '/insights'],
];
const SIZES = {
  // 6.9 inches: 1320 x 2868. The other iPhones use the same one.
  iphone: { width: 440, height: 956 },
  // 1080 x 2160: the tallest that Google takes.
  android: { width: 360, height: 720 },
};
const PORT = 4175;

const server = spawn('npx', ['serve', 'dist', '-s', '-l', String(PORT)], { detached: true });
const browser = await chromium.launch();
try {
  await fetch(`http://localhost:${PORT}`).catch(
    () => new Promise((done) => setTimeout(done, 4000)),
  );
  await Promise.all(
    Object.entries(SIZES).map(async ([name, viewport]) => {
      mkdirSync(`store/${name}`, { recursive: true });
      const context = await browser.newContext({
        viewport,
        deviceScaleFactor: 3,
        baseURL: `http://localhost:${PORT}`,
        locale: 'pt-BR',
        timezoneId: 'America/Sao_Paulo',
        colorScheme: 'dark',
      });
      const page = await context.newPage();
      await page.goto('/welcome');
      await page.getByText('Ver demonstração').click();
      await page.getByTestId('screen-home').waitFor();
      for (const [file, path] of SCREENS) {
        await page.goto(path);
        await page.waitForTimeout(2500);
        await page.screenshot({ path: `store/${name}/${file}.png` });
      }
    }),
  );
} finally {
  await browser.close();
  process.kill(-server.pid);
}
