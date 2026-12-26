// Renders the mark into every icon size. Run with `npm run icons`.
import sharp from 'sharp';

import { brand, markSvg } from '../src/theme/brand';

/** Only the strokes, without the square: Android puts them on its own shape. */
const strokes = (size: number, scale: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512"><path fill="#fff" transform="translate(256 256) scale(${scale}) translate(-256 -256)" d="${brand.mark}"/></svg>`;

const icons = {
  'icon.png': markSvg({ size: 1024, corner: 0 }),
  'android-icon-foreground.png': strokes(1024, 0.76),
  'android-icon-monochrome.png': strokes(1024, 0.76),
  'splash-icon.png': markSvg({ size: 512 }),
  'favicon.png': markSvg({ size: 64, small: true }),
};

async function main() {
  for (const [name, svg] of Object.entries(icons)) {
    const picture = sharp(Buffer.from(svg)).png();
    // The App Store refuses an icon with transparency.
    if (name === 'icon.png') picture.removeAlpha();
    await picture.toFile(`assets/images/${name}`);
  }
  console.log(`icons: ${Object.keys(icons).length} files written`);
}

void main();
