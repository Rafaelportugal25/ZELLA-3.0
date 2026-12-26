import { noticeLink } from '@/lib/notice-link';

it.each([
  '/post/2b1f-9',
  '/messages/abc_1',
  '/people?tab=requests',
  '/profile/me',
  '/event/e1',
  '/events',
  '/admin',
])('opens %s', (href) => expect(noticeLink(href)).toBe(href));

it.each([
  'https://mal.example/post/1',
  '//mal.example',
  'javascript:alert(1)',
  '/settings',
  '/post/../settings',
  '/post/1?x=1',
  '/dev/ui',
  '',
  null,
  undefined,
  { href: '/post/1' },
])('what it does not know goes to the list: %s', (href) =>
  expect(noticeLink(href)).toBe('/notifications'),
);
