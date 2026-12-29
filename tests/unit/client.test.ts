import { z } from 'zod';

import { withoutBroken } from '@/services/supabase/client';

const Page = z.object({
  items: z.array(z.object({ id: z.string(), at: z.iso.datetime() })),
  next: z.string().nullable(),
});
const good = { id: 'a', at: '2026-12-29T10:00:00.000Z' };
const far = { id: 'b', at: '10000-01-01T10:00:00.000Z' };
const rest = (schema: z.ZodType, answer: unknown) => {
  const read = schema.safeParse(answer);
  if (read.success) throw new Error('nothing is broken');
  return withoutBroken(
    answer,
    read.error.issues.map((issue) => issue.path),
  );
};

test('one row that cannot be read leaves, and the others stay', () => {
  expect(rest(Page, { items: [good, far, { ...good, id: 'c' }, far], next: 'x' })).toEqual({
    items: [good, { ...good, id: 'c' }],
    next: 'x',
  });
  const Threads = z.array(
    z.object({ id: z.string(), last: z.object({ event: Page.shape.items.element }) }),
  );
  const threads = [
    { id: '1', last: { event: far } },
    { id: '2', last: { event: good } },
  ];
  expect(rest(Threads, threads)).toEqual([threads[1]]);
  // What came is not changed.
  expect(threads).toHaveLength(2);
});

test('what is wrong outside a list is still an error', () => {
  expect(rest(Page, { items: [far], next: 3 })).toBeNull();
  expect(rest(Page, null)).toBeNull();
});
