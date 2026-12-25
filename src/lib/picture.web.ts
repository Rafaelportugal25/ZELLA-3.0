import type { RefObject } from 'react';
import type { HostInstance } from 'react-native';

import type { PictureResult } from './picture';

async function fileOf(view: RefObject<HostInstance | null>, name: string) {
  // Heavy, and only for who asks for a picture.
  const { default: draw } = await import('html2canvas-pro');
  const canvas = await draw(view.current as unknown as HTMLElement, {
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
