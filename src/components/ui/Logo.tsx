import { View } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';
import { brand } from '@/theme/brand';

/** The "Z" in three strokes, on its navy square. The same in both themes. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="ZELLA">
      <Defs>
        <LinearGradient id="zella-navy" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={brand.navyTop} />
          <Stop offset="1" stopColor={brand.navyBottom} />
        </LinearGradient>
      </Defs>
      <Rect width={512} height={512} rx={brand.corner} fill="url(#zella-navy)" />
      <Path d={size < 48 ? brand.markSmall : brand.mark} fill={brand.white} />
    </Svg>
  );
}

const HEIGHT = 22;

/** The mark and the name, in the color of the text. */
export function Wordmark() {
  const { colors } = useTheme();
  const { width, height } = brand.nameGrid;
  // The role stays outside the drawing: on the web, a heading would take the place of the svg tag.
  return (
    <View accessible accessibilityRole="header" accessibilityLabel="ZELLA" testID="wordmark">
      <Svg width={(HEIGHT * width) / height} height={HEIGHT} viewBox={`0 0 ${width} ${height}`}>
        <G transform={brand.nameMark}>
          <Path d={brand.markSmall} fill={colors.ink} />
        </G>
        <Path d={brand.name} fill={colors.ink} />
      </Svg>
    </View>
  );
}
