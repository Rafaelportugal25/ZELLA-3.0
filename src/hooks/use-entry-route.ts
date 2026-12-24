import type { Href } from 'expo-router';

import { useOnboarding } from '@/store/onboarding';
import { useSession } from '@/store/session';

/** Where the app opens: welcome, the onboarding step left halfway, or home. */
export function useEntryRoute(): Href {
  const signedIn = useSession((s) => s.userId !== null);
  const onboarded = useSession((s) => s.onboarded);
  const step = useOnboarding((s) => s.step);
  if (!signedIn) return '/welcome';
  return onboarded ? '/home' : `/onboarding/${step}`;
}
