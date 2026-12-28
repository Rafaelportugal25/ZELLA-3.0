/*
 * Closes a value before it goes to the database, so that a copy of the database alone opens nothing.
 *
 * Envelope: every value has a random key of its own, and that key is closed with the master key.
 * Both are AES-256-GCM of Web Crypto. What the value is, and whose, goes along as additional data:
 * a value copied to another person, table or field does not open.
 *
 * version (1) | id of the master key (4) | iv (12) + value key closed (48) | iv (12) + value closed
 */

const VERSION = 2;
const ID = 4;
const IV = 12;
const HEADER = 1 + ID;
const WRAPPED = IV + 32 + 16;

const text = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;
const join = (...parts: Uint8Array[]): Bytes => {
  const all = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let at = 0;
  for (const part of parts) {
    all.set(part, at);
    at += part.length;
  }
  return all;
};
const from64 = (value: string): Bytes => Uint8Array.from(atob(value), (c) => c.charCodeAt(0));
const to64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const random = (size: number): Bytes => crypto.getRandomValues(new Uint8Array(size));
const importKey = (raw: Bytes) =>
  crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);

async function lock(key: CryptoKey, value: Bytes, about: Bytes) {
  const iv = random(IV);
  const box = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: about },
    key,
    value,
  );
  return join(iv, new Uint8Array(box));
}
const unlock = async (key: CryptoKey, box: Bytes, about: Bytes): Promise<Bytes> =>
  new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: box.slice(0, IV), additionalData: about },
      key,
      box.slice(IV),
    ),
  );

/** Where a value lives. All of it has to be the same to open it. */
export interface Place {
  person: string;
  table: string;
  field: string;
}
/** It does not open. It never says why. */
export class Sealed extends Error {
  constructor() {
    super('sealed');
  }
}

export interface Vault {
  seal(value: string, place: Place): Promise<string>;
  /** `isOld`: closed with the master key before this one, so it should be closed again. */
  open(sealed: string, place: Place): Promise<{ value: string; isOld: boolean }>;
}

/** The first key closes and opens; the others only open, while a rotation is under way. */
export function vaultOf(current: string, ...old: string[]): Vault {
  let ready: Promise<{ id: Bytes; key: CryptoKey }[]> | undefined;
  const keys = () =>
    (ready ??= Promise.all(
      [current, ...old].map(async (written) => {
        const raw = from64(written);
        // A key written wrong is a fault of ours, and is not kept quiet.
        if (raw.length !== 32) throw new Error('the master key must have 32 bytes');
        const id = new Uint8Array(await crypto.subtle.digest('SHA-256', raw)).slice(0, ID);
        return { id, key: await importKey(raw) };
      }),
    ));
  const aboutOf = ({ person, table, field }: Place, header: Bytes) =>
    join(header, text.encode(JSON.stringify([person, table, field])));

  return {
    seal: async (value, place) => {
      const [{ id, key }] = await keys();
      const header = join(new Uint8Array([VERSION]), id);
      const about = aboutOf(place, header);
      const own = random(32);
      const wrapped = await lock(key, own, about);
      return to64(
        join(header, wrapped, await lock(await importKey(own), text.encode(value), about)),
      );
    },
    open: async (sealed, place) => {
      const known = await keys();
      try {
        const bytes = from64(sealed);
        const header = bytes.slice(0, HEADER);
        if (header[0] !== VERSION) throw new Sealed();
        const at = known.findIndex(({ id }) => id.every((byte, i) => byte === header[i + 1]));
        if (at < 0) throw new Sealed();
        const about = aboutOf(place, header);
        const own = await unlock(known[at].key, bytes.slice(HEADER, HEADER + WRAPPED), about);
        const value = await unlock(await importKey(own), bytes.slice(HEADER + WRAPPED), about);
        return { value: new TextDecoder().decode(value), isOld: at > 0 };
      } catch {
        throw new Sealed();
      }
    },
  };
}
