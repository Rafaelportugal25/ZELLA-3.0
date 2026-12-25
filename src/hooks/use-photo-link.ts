import { useEffect, useSyncExternalStore } from 'react';

import { services, type PhotoLink } from '@/services';

export const isUploaded = (seed: string) => seed.startsWith('storage:');

const links = new Map<string, PhotoLink>();
const listeners = new Set<() => void>();
const waiting = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;

/** A list asks for all of its pictures at once. */
function want(ref: string) {
  waiting.add(ref);
  timer ??= setTimeout(() => {
    timer = undefined;
    const refs = [...waiting];
    waiting.clear();
    services.photo.links(refs).then(
      (found) => {
        for (const ref of refs) if (found[ref]) links.set(ref, found[ref]);
        listeners.forEach((listener) => listener());
      },
      () => undefined, // Without network the picture stays empty until it is shown again.
    );
  }, 16);
}
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const forgetPhotoLinks = () => links.clear();

/** Where a picture that somebody sent can be read, for as long as this person may see it. */
export function usePhotoLink(ref: string): PhotoLink | undefined {
  const link = useSyncExternalStore(
    listen,
    () => links.get(ref),
    () => undefined,
  );
  useEffect(() => {
    const known = links.get(ref);
    if (!known || known.expiresAt < Date.now()) want(ref);
  }, [ref]);
  return link;
}
export const renewPhotoLink = (ref: string) => {
  // Public addresses do not expire: asking again would not change anything.
  if (links.get(ref)?.expiresAt !== Infinity) want(ref);
};
