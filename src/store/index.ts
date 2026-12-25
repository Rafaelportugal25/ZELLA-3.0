import { useAgeGate } from './age-gate';
import { useLive } from './live';
import { useOnboarding } from './onboarding';
import { usePlanStore } from './plan';
import { usePrefs } from './prefs';
import { useSession } from './session';
import { useSocial } from './social';

/** Every persisted store. Startup waits for all of them; the demo reset clears all of them. */
export const persistedStores = [
  usePrefs,
  useSession,
  useSocial,
  usePlanStore,
  useOnboarding,
  useLive,
  useAgeGate,
];
