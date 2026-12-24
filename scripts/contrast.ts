import { contrastRatio } from '../src/lib/contrast';
import { contrastPairs, palettes, type ColorScheme } from '../src/theme/tokens';

let failures = 0;
let checked = 0;
for (const scheme of Object.keys(palettes) as ColorScheme[]) {
  const colors = palettes[scheme];
  for (const { text, on, large } of contrastPairs) {
    for (const background of on) {
      const min = large ? 3 : 4.5;
      const ratio = contrastRatio(colors[text], colors[background]);
      checked++;
      if (ratio < min) {
        failures++;
        console.error(
          `FAIL ${scheme}: ${text} on ${background} = ${ratio.toFixed(2)} (min ${min})`,
        );
      }
    }
  }
}
console.log(`contrast: ${checked - failures}/${checked} pairs ok`);
if (failures > 0) process.exit(1);
