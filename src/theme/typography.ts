import type { TextStyle } from 'react-native';

export const fonts = {
  // Inter: text, labels and buttons.
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  // Inter Tight: titles, names and big numbers.
  tightMedium: 'InterTight_500Medium',
  tight: 'InterTight_600SemiBold',
  tightBold: 'InterTight_700Bold',
  // IBM Plex Mono: Pulse, splits and ids.
  mono: 'IBMPlexMono_500Medium',
  monoRegular: 'IBMPlexMono_400Regular',
  // Instrument Serif: only the welcome title, "Seu ano no ZELLA" and the Pro title.
  serif: 'InstrumentSerif_400Regular',
  serifItalic: 'InstrumentSerif_400Regular_Italic',
} as const;

const tabular: TextStyle = { fontVariant: ['tabular-nums'] };

export const typography = {
  display: { fontFamily: fonts.tightBold, fontSize: 44, lineHeight: 48, letterSpacing: -0.66 },
  hero: { fontFamily: fonts.tight, fontSize: 34, lineHeight: 38, letterSpacing: -0.5 },
  title: { fontFamily: fonts.tight, fontSize: 24, lineHeight: 28, letterSpacing: -0.3 },
  headline: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  callout: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  label: {
    fontFamily: fonts.semibold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.88,
    textTransform: 'uppercase',
  },
  metricXl: {
    fontFamily: fonts.tight,
    fontSize: 56,
    lineHeight: 56,
    letterSpacing: -1.4,
    ...tabular,
  },
  metric: {
    fontFamily: fonts.tight,
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.5,
    ...tabular,
  },
  metricSm: {
    fontFamily: fonts.tight,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.3,
    ...tabular,
  },
  mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 18 },
  serif: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 44, letterSpacing: -0.4 },
} as const satisfies Record<string, TextStyle>;

export type TypographyVariant = keyof typeof typography;

/** Big numbers may grow with the system font, but only up to this factor. */
export const numberMaxScale = 1.3;
