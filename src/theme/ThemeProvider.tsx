import { createContext, useContext, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { usePrefs } from '@/store/prefs';

import { palettes, type ColorScheme, type Palette } from './tokens';

export interface Theme {
  scheme: ColorScheme;
  isDark: boolean;
  colors: Palette;
}

const themes: Record<ColorScheme, Theme> = {
  dark: { scheme: 'dark', isDark: true, colors: palettes.dark },
  light: { scheme: 'light', isDark: false, colors: palettes.light },
};

const ThemeContext = createContext<Theme>(themes.dark);

export function useTheme(): Theme {
  return useContext(ThemeContext);
}

/** Follows the saved preference (dark by default). */
export function ThemeProvider({ children }: PropsWithChildren) {
  const preference = usePrefs((s) => s.theme);
  const system = useColorScheme();
  const scheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  return <ThemeContext value={themes[scheme]}>{children}</ThemeContext>;
}

/** Forces a theme for a subtree, e.g. the component catalog or cards over dark photos. */
export function ThemeScope({ scheme, children }: PropsWithChildren<{ scheme: ColorScheme }>) {
  return <ThemeContext value={themes[scheme]}>{children}</ThemeContext>;
}
