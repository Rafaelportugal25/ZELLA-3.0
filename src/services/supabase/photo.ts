import { SUPABASE_KEY, SUPABASE_URL } from '@/config/backend';
import { preparePhoto } from '@/lib/prepare-photo';
import { ServiceError } from '@/services/errors';
import type { PhotoBucket, PhotoService } from '@/services/types';

import { ask, newId, supabase } from './client';

const PUBLIC: PhotoBucket[] = ['avatars', 'covers'];
/** Seconds that a private address works. */
const LINK_LIFE = 3600;
const TRIES = 3;

/** `fetch` does not say how much was already sent; this does. */
function send(url: string, token: string, body: FormData, onProgress: (part: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', url);
    request.timeout = 60_000;
    request.setRequestHeader('apikey', SUPABASE_KEY);
    request.setRequestHeader('authorization', `Bearer ${token}`);
    request.upload.onprogress = ({ loaded, total }) => total > 0 && onProgress(loaded / total);
    request.onerror = request.ontimeout = () => reject(new ServiceError('network'));
    request.onload = () => {
      const { status, responseText } = request;
      // "Duplicate": the answer of the last try got lost, but the file arrived.
      if (status < 300 || /Duplicate|already exists/.test(responseText)) return resolve();
      reject(new ServiceError(status >= 500 ? 'network' : 'not_allowed'));
    };
    request.send(body);
  });
}

async function sendWithTries(...args: Parameters<typeof send>) {
  for (let left = TRIES - 1; ; left--) {
    try {
      return await send(...args);
    } catch (error) {
      if (left === 0 || !(error instanceof ServiceError) || error.code !== 'network') throw error;
      await new Promise((resolve) => setTimeout(resolve, 800 * (TRIES - left)));
    }
  }
}

const split = (ref: string) => {
  const [, bucket, path] = /^storage:([a-z]+)\/(.+)$/.exec(ref) ?? [];
  return { bucket: bucket as PhotoBucket, path };
};
const small = (path: string) => path.replace(/\.jpg$/, '-s.jpg');

export const photo: PhotoService = {
  upload: async (bucket, uri, onProgress = () => undefined) => {
    const { data } = await supabase().auth.getSession();
    if (!data.session) throw new ServiceError('signed_out');
    const { user, access_token } = data.session;
    // Smaller, and without the place and the camera that the original carries.
    const files = await preparePhoto(uri);
    const path = `${user.id}/${newId()}.jpg`;
    const to = (name: string) => `${SUPABASE_URL}/storage/v1/object/${bucket}/${name}`;
    try {
      await sendWithTries(to(small(path)), access_token, files.small, () => undefined);
      await sendWithTries(to(path), access_token, files.large, onProgress);
    } finally {
      files.clear();
    }
    return `storage:${bucket}/${path}`;
  },
  links: async (refs) => {
    const links: Awaited<ReturnType<PhotoService['links']>> = {};
    const wanted = new Map<PhotoBucket, { ref: string; path: string }[]>();
    for (const ref of refs) {
      const { bucket, path } = split(ref);
      if (!path) continue;
      if (PUBLIC.includes(bucket)) {
        const base = `${SUPABASE_URL}/storage/v1/object/public/${bucket}/`;
        links[ref] = { large: base + path, small: base + small(path), expiresAt: Infinity };
      } else wanted.set(bucket, [...(wanted.get(bucket) ?? []), { ref, path }]);
    }
    const expiresAt = Date.now() + (LINK_LIFE - 120) * 1000;
    for (const [bucket, files] of wanted) {
      const signed = await ask(
        supabase()
          .storage.from(bucket)
          .createSignedUrls(
            files.flatMap(({ path }) => [path, small(path)]),
            LINK_LIFE,
          ),
      );
      const byPath = new Map(signed.map(({ path, signedUrl }) => [path, signedUrl]));
      for (const { ref, path } of files) {
        const large = byPath.get(path);
        // Without the address, the person can no longer see it.
        if (large) links[ref] = { large, small: byPath.get(small(path)) ?? large, expiresAt };
      }
    }
    return links;
  },
};
