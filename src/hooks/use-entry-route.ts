import type { Href } from 'expo-router';

import { useOnboarding } from '@/store/onboarding';
import { useSession } from '@/store/session';

/** Where the app opens: welcome, the second factor, the birth date, the onboarding step left halfway, or home. */
export function useEntryRoute(): Href {
  const signedIn = useSession((s) => s.userId !== null);
  const onboarded = useSession((s) => s.onboarded);
  const needsBirthDate = useSession((s) => s.needsBirthDate);
  const needsCode = useSession((s) => s.needsCode);
  const step = useOnboarding((s) => s.step);
  if (!signedIn) return '/welcome';
  if (needsCode) return '/code';
  if (needsBirthDate) return '/birth-date';
  return onboarded ? '/home' : `/onboarding/${step}`;
}
