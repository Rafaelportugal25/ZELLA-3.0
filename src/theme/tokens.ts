// Design tokens "ZELLA Mono Blue" (APP-3.0.md, section 6). Pure data: no React Native imports, so
// Node scripts can read it.

export type ColorScheme = 'dark' | 'light';

const dark = {
  bg: '#000000',
  surface: '#0E0E10',
  surface2: '#161619',
  line: '#26262B',
  ink: '#FFFFFF',
  muted: '#A1A1AA',
  subtle: '#8E8E96',
  /** Fills only: on black it has 3.5:1. Text and icons use `blueText`. */
  blue: '#1F4BFF',
  blueText: '#6F8CFF',
  blueSoft: 'rgba(31,75,255,0.16)',
  onBlue: '#FFFFFF',
  /** Errors and destructive actions, nothing else. */
  danger: '#FF453A',
  scrim: 'rgba(0,0,0,0.55)',

  // Component roles
  track: '#26262B',
  /** Second series of a chart: ink at 35%. */
  compare: 'rgba(255,255,255,0.35)',
  bar: 'rgba(14,14,16,0.92)',
  barBlur: 'rgba(14,14,16,0.55)',
  shimmer: 'rgba(255,255,255,0.06)',
  shadow: 'transparent',
  /** Panels and buttons over photos. The same in both themes, like the photos. */
  glass: 'rgba(12,12,14,0.62)',
  glassLine: 'rgba(255,255,255,0.14)',
};

export type Palette = Record<keyof typeof dark, string>;

const light: Palette = {
  bg: '#FFFFFF',
  surface: '#F5F5F7',
  surface2: '#ECECEF',
  line: '#E4E4E7',
  ink: '#0A0A0B',
  muted: '#5F5F69',
  subtle: '#66666F',
  blue: '#1F4BFF',
  blueText: '#1F4BFF',
  blueSoft: '#EEF2FF',
  onBlue: '#FFFFFF',
  danger: '#C80014',
  scrim: 'rgba(0,0,0,0.45)',

  track: '#DEDEE3',
  compare: 'rgba(10,10,11,0.35)',
  bar: 'rgba(255,255,255,0.94)',
  barBlur: 'rgba(255,255,255,0.6)',
  shimmer: 'rgba(255,255,255,0.7)',
  shadow: 'rgba(10,10,11,0.06)',
  glass: 'rgba(12,12,14,0.62)',
  glassLine: 'rgba(255,255,255,0.14)',
};

export const palettes: Record<ColorScheme, Palette> = { dark, light };

/** Over photos, the same in both themes: a light gradient would wash the picture out. */
export const gradients = {
  /** Under text: clear until 45% of the height, black at the bottom. */
  photoScrim: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.94)'],
  /** The same on a hero, all the way to black. */
  heroScrim: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.62)', 'rgb(0,0,0)'],
  /** Behind buttons at the top of a photo. */
  photoTop: ['rgba(0,0,0,0.5)', 'rgba(0,0,0,0)'],
  /** Blue tone of the heroes, over the photo. Never in the feed. */
  heroTone: ['rgba(31,75,255,0.38)', 'rgba(31,75,255,0.22)', 'rgba(0,0,0,0)'],
  /** Blue to black: Pro, achievements, the athlete card. */
  blue: ['#1F4BFF', '#0B1C66', '#000000'],
  /** Covers drawn by the app: podcasts and books. */
  cover: ['#1F4BFF', '#0B1C66'],
} as const;

/** Where the stops of `photoScrim` sit. */
/** Marks of other companies that must keep their colors. Nothing else in the app uses them. */
export const brandColors = {
  google: { red: '#EA4335', blue: '#4285F4', yellow: '#FBBC05', green: '#34A853' },
} as const;

export const scrimStops = [0.35, 0.68, 1] as const;

/** Backgrounds of a story without a photo. All dark enough for white text. */
export const storyGradients = {
  blue: ['#1F4BFF', '#0B1C66'],
  night: ['#0B1C66', '#000000'],
  graphite: ['#3A3A42', '#0E0E10'],
  ink: ['#17171A', '#000000'],
} as const;

/** Opacity of the blue for each step of intensity, weakest first. Below 40% it is lost on black. */
export const intensity = [0.4, 0.55, 0.7, 0.85, 1] as const;

/** Blue at one of the five intensities, as #RRGGBBAA. */
export const blueAt = (step: number) => {
  const opacity = intensity[Math.min(intensity.length - 1, Math.max(0, Math.round(step)))];
  const alpha = Math.round(opacity * 255).toString(16);
  return `${dark.blue}${alpha.padStart(2, '0').toUpperCase()}`;
};

/** Phone frame shown around the app on wide browser windows. */
export const frame = {
  width: 390,
  height: 844,
  radius: 44,
  minWindowWidth: 520,
  backdrop: '#000000',
  border: '#26262B',
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 40,
  giant: 56,
} as const;

export const radius = { sm: 10, md: 16, lg: 24, xl: 32, pill: 999 } as const;

export const layout = {
  gutter: 20,
  headerHeight: 64,
  tabBarHeight: 64,
  tabBarOffset: 12,
  tabBarGutter: 16,
  minTouch: 44,
} as const;

export const motion = {
  spring: { damping: 20, stiffness: 220, mass: 0.9 },
  pressScale: 0.98,
  /** Screens and cards coming in. */
  enterMs: 220,
  countMs: 600,
  ringMs: 900,
} as const;

/** Text/background pairs checked by scripts/contrast.ts. `large` pairs need 3:1, the rest 4.5:1. */
export const contrastPairs: { text: keyof Palette; on: (keyof Palette)[]; large?: boolean }[] = [
  { text: 'ink', on: ['bg', 'surface', 'surface2'] },
  { text: 'muted', on: ['bg', 'surface', 'surface2'] },
  { text: 'subtle', on: ['bg', 'surface', 'surface2'] },
  { text: 'blueText', on: ['bg', 'surface', 'surface2'] },
  { text: 'danger', on: ['bg', 'surface', 'surface2'] },
  { text: 'blue', on: ['bg', 'surface', 'surface2'], large: true },
  { text: 'onBlue', on: ['blue'] },
  { text: 'bg', on: ['ink'] },
];
