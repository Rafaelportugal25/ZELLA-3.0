import * as SecureStore from 'expo-secure-store';

/** The keychain holds small values, and a session does not fit in one. */
const CHUNK = 1800;
const keyOf = (name: string, part: number | 'count') => `${name.replace(/[^\w.-]/g, '_')}.${part}`;

async function clear(name: string) {
  const count = Number(await SecureStore.getItemAsync(keyOf(name, 'count')));
  await SecureStore.deleteItemAsync(keyOf(name, 'count'));
  for (let i = 0; i < count; i++) await SecureStore.deleteItemAsync(keyOf(name, i));
}

/** Where the session stays in the phone: encrypted by the system, never in the common storage. */
export const sessionStorage = {
  getItem: async (name: string) => {
    const count = Number(await SecureStore.getItemAsync(keyOf(name, 'count')));
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(keyOf(name, i))),
    );
    // Half a session is no session.
    return parts.every((part) => part !== null) ? parts.join('') : null;
  },
  setItem: async (name: string, value: string) => {
    await clear(name);
    const parts = value.match(new RegExp(`[\\s\\S]{1,${CHUNK}}`, 'g')) ?? [];
    for (const [i, part] of parts.entries()) await SecureStore.setItemAsync(keyOf(name, i), part);
    // Last, so that an interrupted save reads as nothing.
    await SecureStore.setItemAsync(keyOf(name, 'count'), String(parts.length));
  },
  removeItem: clear,
};
