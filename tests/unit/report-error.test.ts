import { describeError, screenOf } from '@/lib/report-error';
import { ServiceError } from '@/services/errors';

test('what broke goes without what was in it', () => {
  const error = new TypeError('Ana Souza da Rocinha não encontrada');
  error.stack =
    'TypeError: Ana Souza\n    at f (https://zella.app/_expo/index-ab.js:12:3456)\n    at g';
  expect(describeError(error)).toBe('TypeError 12:3456');
  expect(describeError(new ServiceError('sold_out'))).toBe('ServiceError sold_out');
  expect(describeError('Ana')).toBe('unknown');
  expect(screenOf(['(app)', '(tabs)', 'profile', '[id]'])).toBe('/profile/[id]');
});
