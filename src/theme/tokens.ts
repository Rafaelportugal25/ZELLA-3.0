// Design tokens (APP.md, section 5). Pure data: no React Native imports, so Node scripts can read it.

export type ColorScheme = 'dark' | 'light';

const dark = {
  bg: '#050B18',
  surface: '#0B1630',
  surfaceRaised: '#12204A',
  glass: 'rgba(255,255,255,0.06)',
  line: '#1C2A4A',
  ink: '#FFFFFF',
  muted: '#9AA3B8',
  brand: '#3B6FF5',
  navy: '#0E1F45',
  volt: '#C8F542',
  voltInk: '#0A0A0A',
  good: '#22C55E',
  warn: '#F5B82E',
  bad: '#FF5A4E',

  // Accessible companions: the spec colors above stay for charts, rings and icons;
  // small text and filled buttons use these so every pair reaches 4.5:1.
  brandText: '#7FA2FF',
  goodText: '#22C55E',
  warnText: '#F5B82E',
  badText: '#FF6B60',
  brandFill: '#2F61E8',
  badFill: '#CF2A20',
  onFill: '#FFFFFF',

  // Component roles
  solid: '#FFFFFF',
  onSolid: '#0A0A0A',
  track: '#1C2A4A',
  tabBar: 'rgba(18,32,74,0.95)',
  tabBarBlur: 'rgba(18,32,74,0.55)',
  scrim: 'rgba(0,0,0,0.6)',
  shimmer: 'rgba(255,255,255,0.07)',
  shadow: 'transparent',
};

export type Palette = Record<keyof typeof dark, string>;

const light: Palette = {
  bg: '#FFFFFF',
  surface: '#F4F6FA',
  surfaceRaised: '#FFFFFF',
  glass: 'rgba(255,255,255,0.7)',
  line: '#E6E9EF',
  ink: '#0A0A0A',
  muted: '#646B79',
  brand: '#2559EB',
  navy: '#0E1F45',
  volt: '#C8F542',
  voltInk: '#0A0A0A',
  good: '#16A34A',
  warn: '#B7791F',
  bad: '#E0352B',

  brandText: '#2559EB',
  goodText: '#15803D',
  warnText: '#8F5A12',
  badText: '#CF2A20',
  brandFill: '#2559EB',
  badFill: '#CF2A20',
  onFill: '#FFFFFF',

  solid: '#0A0A0A',
  onSolid: '#FFFFFF',
  track: '#E6E9EF',
  tabBar: 'rgba(255,255,255,0.95)',
  tabBarBlur: 'rgba(255,255,255,0.6)',
  scrim: 'rgba(10,10,10,0.45)',
  shimmer: 'rgba(255,255,255,0.8)',
  shadow: 'rgba(10,10,10,0.08)',
};

export const palettes: Record<ColorScheme, Palette> = { dark, light };

/** Named gradients, identical in both themes. */
export const gradients = {
  heroBlue: ['#0E1F45', '#050B18'],
  heroGlow: 'rgba(59,111,245,0.35)',
  photoScrim: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.85)'],
  pro: ['#3B6FF5', '#C8F542'],
  story: ['#C8F542', '#3B6FF5'],
  /** Covers drawn by the app: podcasts and books. */
  cover: ['#2F61E8', '#0E1F45'],
  /** `pro` with the volt kept to a corner, so white text reads over the rest. */
  achievement: ['#1D3FA8', '#2F61E8', '#C8F542'],
} as const;

/** Backgrounds of a story without a photo. All dark enough for white text. */
export const storyGradients = {
  blue: ['#2F61E8', '#0E1F45'],
  night: ['#12204A', '#050B18'],
  ember: ['#B4475F', '#3A1230'],
  forest: ['#0F766E', '#0B2A33'],
} as const;

/** One quiet hue per sport, for icons and charts. */
export const sportColors = {
  run: '#5B8CFF',
  cycling: '#F2A65A',
  hyrox: '#E8637A',
  crossfit: '#D9764A',
  triathlon: '#4FB6C9',
  swim: '#3FA7F0',
  strength: '#9A8CF2',
  padel: '#5CC48F',
  beach_tennis: '#E9C46A',
  tennis: '#A3C65C',
  soccer: '#6FBF73',
  yoga: '#C58BE0',
} as const;

/** Metal of each level. All light enough for `voltInk`. */
export const tierColors = {
  bronze: '#D49A6A',
  silver: '#C3CCDD',
  gold: '#EDC04B',
  elite: '#8FB0FF',
} as const;

/** Generated sport art (SportImage) and avatars. The same in both themes, like photos. */
export const art = {
  night: '#060C1C',
  dusk: '#142B5E',
  dawn: '#FF9E6B',
  sun: '#FFE3BF',
  light: '#FFFFFF',
} as const;
/** Pairs dark enough for white initials. */
export const avatarGradients = [
  ['#3B5BDB', '#1B2F73'],
  ['#0F766E', '#0B3F4A'],
  ['#7C3AED', '#3B1D7A'],
  ['#B4475F', '#5A1F3C'],
  ['#A3561F', '#57290F'],
  ['#2F6F3E', '#173A24'],
] as const;

/** Phone frame shown around the app on wide browser windows. */
export const frame = {
  width: 390,
  height: 844,
  radius: 44,
  minWindowWidth: 520,
  backdrop: '#02050C',
  border: '#1C2A4A',
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 40 } as const;

export const radius = { pill: 999, card: 24, hero: 32, sheet: 28, inner: 16 } as const;

export const layout = {
  gutter: 20,
  headerHeight: 64,
  tabBarHeight: 68,
  tabBarOffset: 16,
  minTouch: 44,
} as const;

export const motion = {
  spring: { damping: 18, stiffness: 180, mass: 0.9 },
  pressScale: 0.97,
  countMs: 700,
} as const;

/** Text/background pairs checked by scripts/contrast.ts. `large` pairs need 3:1, the rest 4.5:1. */
export const contrastPairs: { text: keyof Palette; on: (keyof Palette)[]; large?: boolean }[] = [
  { text: 'ink', on: ['bg', 'surface', 'surfaceRaised'] },
  { text: 'muted', on: ['bg', 'surface', 'surfaceRaised'] },
  { text: 'brandText', on: ['bg', 'surface', 'surfaceRaised'] },
  { text: 'goodText', on: ['bg', 'surface', 'surfaceRaised'] },
  { text: 'warnText', on: ['bg', 'surface', 'surfaceRaised'] },
  { text: 'badText', on: ['bg', 'surface', 'surfaceRaised'] },
  { text: 'good', on: ['bg', 'surface', 'surfaceRaised'], large: true },
  { text: 'warn', on: ['bg', 'surface', 'surfaceRaised'], large: true },
  { text: 'bad', on: ['bg', 'surface', 'surfaceRaised'], large: true },
  { text: 'voltInk', on: ['volt'] },
  { text: 'onFill', on: ['brandFill', 'badFill', 'navy'] },
  { text: 'onSolid', on: ['solid'] },
];
