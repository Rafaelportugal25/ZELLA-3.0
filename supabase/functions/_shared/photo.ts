/** Enough to pass the camera's notes and the preview that come before the picture. */
export const PHOTO_HEAD = 262_144;

/**
 * Whether these are the first bytes of a JPEG: its parts, one after the other, up to the size of the
 * picture. Pure, so that it is tested without a server (tests/unit/photo-file.test.ts).
 */
export function isJpeg(bytes: Uint8Array): boolean {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let at = 2;
  while (at + 4 <= bytes.length) {
    if (bytes[at] !== 0xff) return false;
    const kind = bytes[at + 1];
    // Any number of these may come before a part.
    if (kind === 0xff) {
      at += 1;
      continue;
    }
    const isSize = kind >= 0xc0 && kind <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(kind);
    if (isSize) {
      if (at + 9 > bytes.length) return false;
      const height = (bytes[at + 5] << 8) | bytes[at + 6];
      const width = (bytes[at + 7] << 8) | bytes[at + 8];
      return height > 0 && width > 0;
    }
    // Tables, notes of the camera and comments. Nothing else comes before the size.
    const isPart = kind === 0xc4 || (kind >= 0xdb && kind <= 0xfe && kind !== 0xda);
    const length = (bytes[at + 2] << 8) | bytes[at + 3];
    if (!isPart || length < 2) return false;
    at += 2 + length;
  }
  // Every part was right, and the size comes after what was read.
  return bytes.length >= PHOTO_HEAD;
}
