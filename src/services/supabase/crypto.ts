import { CryptoDigestAlgorithm, digest, getRandomValues, randomUUID } from 'expo-crypto';

/** The phone has no Web Crypto, and without it the PKCE challenge would travel in clear text. */
const target = globalThis as { crypto?: Partial<Crypto> };
if (!target.crypto?.subtle) {
  target.crypto = {
    ...target.crypto,
    getRandomValues: getRandomValues as Crypto['getRandomValues'],
    randomUUID: randomUUID as Crypto['randomUUID'],
    subtle: {
      digest: (_: AlgorithmIdentifier, data: BufferSource) =>
        digest(CryptoDigestAlgorithm.SHA256, data as Uint8Array<ArrayBuffer>),
    } as SubtleCrypto,
  };
}
export { randomUUID as newId };
