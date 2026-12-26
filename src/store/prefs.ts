import type { Units } from '@/lib/format';
import type { Notification } from '@/types/models';

import { createPersisted } from './persisted';

export type ThemePreference = 'dark' | 'light' | 'system';

interface Prefs {
  theme: ThemePreference;
  /** For workouts. Races and challenges are always in kilometres. */
  units: Units;
  /** Kinds of notification the person turned off. */
  silenced: Partial<Record<Notification['kind'], boolean>>;
  /** The words of a message may appear on the locked screen. */
  showMessageText: boolean;
}

export const usePrefs = createPersisted<Prefs>('prefs', {
  theme: 'dark',
  units: 'km',
  silenced: {},
  showMessageText: false,
});

export const setTheme = (theme: ThemePreference) => usePrefs.setState({ theme });
export const setUnits = (units: Units) => usePrefs.setState({ units });
export const setShowMessageText = (showMessageText: boolean) =>
  usePrefs.setState({ showMessageText });
export const setSilenced = (kinds: readonly Notification['kind'][], on: boolean) =>
  usePrefs.setState(({ silenced }) => ({
    silenced: { ...silenced, ...Object.fromEntries(kinds.map((kind) => [kind, on])) },
  }));
