import Svg, { Path, Rect } from 'react-native-svg';

import { fonts, useTheme } from '@/theme';

import { Text } from './Text';

/** White "Z" on the navy square. Keep the path in sync with scripts/generate-icons.mjs. */
export function Logo({ size = 40 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="ZELLA">
      <Rect width={100} height={100} rx={24} fill={colors.navy} />
      <Path d="M24 24H78L76 38L45 62H74L71 76H20L22 62L53 38H22Z" fill={colors.onFill} />
    </Svg>
  );
}

export function Wordmark() {
  return (
    <Text
      accessibilityRole="header"
      style={{ fontFamily: fonts.extrabold, fontSize: 20, lineHeight: 26, letterSpacing: 6 }}
    >
      ZELLA
    </Text>
  );
}
