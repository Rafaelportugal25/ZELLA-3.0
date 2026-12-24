import { useRouter, type Href } from 'expo-router';

/** Back, or `fallback` when the screen was opened straight from a link. */
export function useGoBack(fallback: Href = '/home') {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(fallback));
}
