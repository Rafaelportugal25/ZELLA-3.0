import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { toSquare } from '@/lib/track';
import { useTheme } from '@/theme';

interface RouteMapProps {
  /** Latitude and longitude of each point. */
  route: readonly (readonly number[])[];
  accessibilityLabel: string;
}

const SIZE = 200;
const MARGIN = 20;

/** The path that was really done, north up, without a map behind. Fills its parent. */
export function RouteMap({ route, accessibilityLabel }: RouteMapProps) {
  const { colors } = useTheme();
  const points = toSquare(route).map(({ x, y }) => ({
    x: MARGIN + x * (SIZE - MARGIN * 2),
    y: MARGIN + y * (SIZE - MARGIN * 2),
  }));
  const [start, end] = [points[0], points[points.length - 1]];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.fill, { backgroundColor: colors.surface2 }]}
    >
      <Svg width="100%" height="100%" viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <Path
          d={`M${points.map(({ x, y }) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}`}
          fill="none"
          stroke={colors.blue}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={end.x} cy={end.y} r={5} fill={colors.ink} />
        <Circle cx={start.x} cy={start.y} r={5} fill={colors.blue} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});
