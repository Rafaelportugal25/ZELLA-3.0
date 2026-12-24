import { contrastRatio } from '@/lib/contrast';
import { formatNumber } from '@/lib/format';
import { palettes } from '@/theme/tokens';

describe('formatNumber', () => {
  it.each([
    [12.4, 1, '12,4'],
    [1234.5, 1, '1.234,5'],
    [1000000, 0, '1.000.000'],
    [0, 0, '0'],
    [-3.26, 1, '-3,3'],
    [-0.01, 1, '0,0'],
  ])('%p with %p decimals → %p', (value, decimals, expected) => {
    expect(formatNumber(value, decimals)).toBe(expected);
  });
});

describe('contrastRatio', () => {
  it('matches the WCAG extremes', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contrastRatio('#0A0A0A', '#0A0A0A')).toBe(1);
  });
});

it('both themes define the same tokens', () => {
  expect(Object.keys(palettes.light).sort()).toEqual(Object.keys(palettes.dark).sort());
});
