import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { dropFile, photoPart } from './photo-part';

const SIZES = { large: 1600, small: 480 };

/** The two versions of a picture, turned the right way and with nothing hidden inside. */
export async function preparePhoto(uri: string): Promise<{
  large: FormData;
  small: FormData;
  /** Erases the versions from the phone, after they were sent. */
  clear: () => void;
}> {
  // Drawing it again is what drops the EXIF, with the place where it was taken.
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  const isWide = original.width >= original.height;
  const longest = Math.max(original.width, original.height);
  const files: string[] = [];
  const version = async (side: number) => {
    const context = ImageManipulator.manipulate(original);
    if (longest > side) context.resize(isWide ? { width: side } : { height: side });
    const image = await context.renderAsync();
    const file = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
    const body = new FormData();
    body.append('cacheControl', '31536000');
    files.push(file.uri);
    await photoPart(body, file.uri);
    return body;
  };
  return {
    large: await version(SIZES.large),
    small: await version(SIZES.small),
    clear: () => files.forEach(dropFile),
  };
}
