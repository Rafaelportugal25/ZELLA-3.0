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
  // The banner of Google Play: 1024 x 500, no transparency. The mark is the one of generate-icons.mjs.
  const banner = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await banner.goto(`http://localhost:${PORT}/welcome`);
  await banner.getByText('Ver demonstração').waitFor();
  await banner.evaluate(() => {
    const fonts = [...document.fonts].map((font) => font.family.replaceAll('"', ''));
    const title = fonts.find((name) => /Tight.*(Semi|Bold|600|700)/i.test(name)) ?? 'sans-serif';
    document.body.innerHTML = `
      <div style="position:fixed;inset:0;background:#000;color:#fff;display:flex;align-items:center;gap:56px;padding:0 96px;font-family:'${title}'">
        <svg width="168" height="168" viewBox="0 0 100 100"><rect width="100" height="100" rx="24" fill="#1F4BFF"/><path d="M24 24H78L76 38L45 62H74L71 76H20L22 62L53 38H22Z" fill="#fff"/></svg>
        <div><div style="font-size:104px;line-height:1;letter-spacing:-3px">ZELLA</div>
        <div style="font-size:34px;line-height:1.3;color:#a1a1aa;margin-top:16px">Treino, provas e comunidade</div></div>
      </div>`;
  });
  await banner.evaluate(() => document.fonts.ready);
  await banner.waitForTimeout(500);
  await banner.screenshot({ path: 'store/android/destaque.png' });
} finally {
  await browser.close();
  process.kill(-server.pid);
}
