// Renders the ZELLA "Z" mark into every icon size. Run with `npm run icons`.
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';

const out = (name) => fileURLToPath(new URL(`../assets/images/${name}`, import.meta.url));
const NAVY = '#0E1F45';
// Same path as src/components/ui/Logo.tsx, drawn on a 100 x 100 grid.
const Z = 'M24 24H78L76 38L45 62H74L71 76H20L22 62L53 38H22Z';

const svg = ({ size, bg = null, rounded = 0, scale = 1, color = '#FFFFFF' }) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  ${bg ? `<rect width="100" height="100" rx="${rounded}" fill="${bg}"/>` : ''}
  <path d="${Z}" fill="${color}" transform="translate(50 50) scale(${scale}) translate(-49 -50)"/>
</svg>`;

const icons = {
  'icon.png': { size: 1024, bg: NAVY },
  'android-icon-foreground.png': { size: 1024, scale: 0.62 },
  'android-icon-monochrome.png': { size: 1024, scale: 0.62 },
  'splash-icon.png': { size: 512, bg: NAVY, rounded: 24 },
  'favicon.png': { size: 64, bg: NAVY, rounded: 24 },
};

const browser = await chromium.launch();
for (const [name, options] of Object.entries(icons)) {
  const page = await browser.newPage({ viewport: { width: options.size, height: options.size } });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(options)}`);
  await page.screenshot({ path: out(name), omitBackground: true });
  await page.close();
}
await browser.close();
console.log(`icons: ${Object.keys(icons).length} files written`);
