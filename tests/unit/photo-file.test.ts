import { isJpeg, PHOTO_HEAD } from '../../supabase/functions/_shared/photo';

const note = (kind: number, size: number) => [
  0xff,
  kind,
  (size + 2) >> 8,
  (size + 2) & 255,
  ...new Array<number>(size).fill(1),
];
const START = [0xff, 0xd8];
const SIZE = [0xff, 0xc0, 0, 17, 8, 4, 0, 4, 0, 3];
const text = (value: string) => [...value].map((letter) => letter.charCodeAt(0));

test('a photo is a photo, with or without the notes of the camera', () => {
  expect(isJpeg(new Uint8Array([...START, ...note(0xe0, 14), ...note(0xdb, 65), ...SIZE]))).toBe(
    true,
  );
  expect(isJpeg(new Uint8Array([...START, ...note(0xe1, 9000), 0xff, ...SIZE]))).toBe(true);
});

test('what comes after the part that is read is given the benefit of the doubt', () => {
  const notes = Array.from({ length: 5 }, () => note(0xe2, 65_000)).flat();
  expect(isJpeg(new Uint8Array([...START, ...notes]).slice(0, PHOTO_HEAD))).toBe(true);
});

test.each([
  ['nothing', []],
  ['a program', text('MZ<script>alert(1)</script>')],
  ['a page', text('<!doctype html><script>alert(1)</script>')],
  ['a program with the first letters of a photo', [...START, 0xff, 0xe0, ...text('MZ')]],
  ['a program after the first part', [...START, ...note(0xe0, 14), ...text('MZ program here')]],
  ['only the beginning', START],
  ['a picture without a size', [...START, 0xff, 0xc0, 0, 17, 8, 0, 0, 0, 0, 3]],
  ['a PNG', [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]],
])('%s is not a photo', (_, bytes) => {
  expect(isJpeg(new Uint8Array(bytes))).toBe(false);
});
