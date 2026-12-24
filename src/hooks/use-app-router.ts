import { useRouter, type Href } from 'expo-router';
import { useMemo } from 'react';

/** Taps closer than this on the same link count as one. */
const REPEAT_MS = 700;
let last: { href: string; at: number } | undefined;

/** The router, except that a double tap does not open the same screen twice. */
export function useAppRouter(): ReturnType<typeof useRouter> {
  const router = useRouter();
  return useMemo(
    () => ({
      ...router,
      push: (href: Href, options) => {
        const key = JSON.stringify(href);
        const now = Date.now();
        if (last?.href === key && now - last.at < REPEAT_MS) return;
        last = { href: key, at: now };
        router.push(href, options);
      },
    }),
    [router],
  );
}
