import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';

/** Hands a text file to the person: the share sheet of the phone decides where it goes. */
export async function saveTextFile(name: string, text: string, mimeType: string) {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(text);
  try {
    await shareAsync(file.uri, { mimeType, dialogTitle: name });
  } finally {
    file.delete();
  }
}
