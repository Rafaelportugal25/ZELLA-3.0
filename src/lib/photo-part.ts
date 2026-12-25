import { File } from 'expo-file-system';

/** Adds the file of the phone to what is going to be sent. */
export async function photoPart(body: FormData, uri: string) {
  // React Native reads the file by itself; the type only knows the browser's version.
  body.append('', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
}

export function dropFile(uri: string) {
  try {
    new File(uri).delete();
  } catch {
    // Already gone: the phone also clears this folder by itself.
  }
}
