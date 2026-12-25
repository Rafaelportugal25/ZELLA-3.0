import { copy } from '@/lib/copy';

/**
 * Words that only the demo may say. Each place is listed by hand: a new one fails here until
 * somebody checks that a real account never shows it.
 */
const DEMO_ONLY = /simulad|simulaç|demonstra|fict[ií]c|ilustrativ/i;

function texts(value: unknown, path = ''): [string, string][] {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    try {
      return texts((value as (...args: unknown[]) => unknown)('x', 'x', 'x'), path);
    } catch {
      return [];
    }
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      texts(item, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

test('the words of the demo stay in the texts of the demo', () => {
  const found = texts(copy)
    .filter(([, text]) => DEMO_ONLY.test(text))
    .map(([path]) => path);
  expect(found).toMatchSnapshot();
});
