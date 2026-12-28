import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';

import type { PictureResult } from './picture';

const PHOTOS_MS = 5000;

/** Until a photo arrives, a blurred copy (`blob:`) is in its place, and it would be in the picture. */
async function photosOf(view: HTMLElement) {
  const limit = Date.now() + PHOTOS_MS;
  const isMissing = (img: HTMLImageElement) => !img.complete || img.src.startsWith('blob:');
  while ([...view.querySelectorAll('img')].some(isMissing) && Date.now() < limit)
    await new Promise((done) => setTimeout(done, 100));
}

async function fileOf(view: RefObject<HostInstance | null>, name: string) {
  // Heavy, and only for who asks for a picture.
  const { default: draw } = await import('html2canvas-pro');
  const element = view.current as unknown as HTMLElement;
  await photosOf(element);
  const canvas = await draw(element, {
    useCORS: true,
    scale: 3,
    backgroundColor: null,
    logging: false,
  });
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'));
  if (!blob) throw new Error('no picture');
  return new File([blob], `${name}.png`, { type: 'image/png' });
}

function download(file: File): PictureResult {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return 'saved';
}

export const savePicture = async (view: RefObject<HostInstance | null>, name: string) =>
  download(await fileOf(view, name));

/** Browsers of phones share files; the others get the download. */
export async function sharePicture(
  view: RefObject<HostInstance | null>,
  name: string,
): Promise<PictureResult> {
  const file = await fileOf(view, name);
  if (!navigator.canShare?.({ files: [file] })) return download(file);
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    // Closing the sheet is a choice, not a failure.
    if ((error as Error).name !== 'AbortError') return download(file);
  }
  return 'shared';
}
