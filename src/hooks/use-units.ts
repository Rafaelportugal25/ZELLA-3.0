import { usePrefs } from '@/store/prefs';

/** Kilometres or miles, for the numbers of a workout. */
export const useUnits = () => usePrefs((s) => s.units);
