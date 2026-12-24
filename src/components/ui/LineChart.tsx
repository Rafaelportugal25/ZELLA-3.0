import { useId, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { space, useTheme } from '@/theme';

import { Text } from './Text';

interface LineChartProps {
  values: number[];
  format: (value: number) => string;
  color?: string;
  /** Labels under the first and the last point. */
  ends: [first: string, last: string];
  accessibilityLabel: string;
  height?: number;
  /** For pace: a lower number is drawn higher. */
  lowerIsBetter?: boolean;
}

const PAD = 8;

/** Line over a fading area, with the lowest and highest values on the axis. */
export function LineChart({
  values,
  format,
  color: chosen,
  ends,
  accessibilityLabel,
  height = 132,
  lowerIsBetter = false,
}: LineChartProps) {
  const { colors } = useTheme();
  const color = chosen ?? colors.blue;
  const id = useId().replace(/\W/g, '');
  const [width, setWidth] = useState(0);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const inner = height - PAD * 2;

  const points = values.map((value, i) => {
    const ratio = high === low ? 0.5 : (value - low) / (high - low);
    return {
      x: PAD + (values.length > 1 ? i / (values.length - 1) : 0.5) * (width - PAD * 2),
      y: PAD + (lowerIsBetter ? ratio : 1 - ratio) * inner,
    };
  });
  // Curves whose handles sit halfway never go past the values.
  const line = points
    .map(({ x, y }, i) => {
      if (i === 0) return `M${x} ${y}`;
      const middle = (points[i - 1].x + x) / 2;
      return `C${middle} ${points[i - 1].y} ${middle} ${y} ${x} ${y}`;
    })
    .join('');
  const last = points[points.length - 1];
  const [top, bottom] = lowerIsBetter ? [low, high] : [high, low];

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={styles.row}>
        <View style={styles.plot} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width > 0 ? (
            <Svg width={width} height={height}>
              <Defs>
                <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={color} stopOpacity="0.32" />
                  <Stop offset="1" stopColor={color} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              {[PAD, height / 2, height - PAD].map((y) => (
                <Line key={y} x1={0} x2={width} y1={y} y2={y} stroke={colors.line} />
              ))}
              <Path d={`${line}V${height}H${points[0].x}Z`} fill={`url(#${id})`} />
              <Path d={line} fill="none" stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
              <Circle
                cx={last.x}
                cy={last.y}
                r={5}
                fill={color}
                stroke={colors.surface}
                strokeWidth={2}
              />
            </Svg>
          ) : (
            <View style={{ height }} />
          )}
        </View>
        <View style={[styles.axis, { height }]}>
          <Text variant="callout" color="muted">
            {format(top)}
          </Text>
          <Text variant="callout" color="muted">
            {format(bottom)}
          </Text>
        </View>
      </View>
      <View style={styles.ends}>
        <Text variant="callout" color="muted">
          {ends[0]}
        </Text>
        <Text variant="callout" color="muted">
          {ends[1]}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  plot: { flex: 1 },
  axis: { width: 36, justifyContent: 'space-between' },
  ends: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: space.xs,
    marginRight: 36 + space.sm,
  },
});
