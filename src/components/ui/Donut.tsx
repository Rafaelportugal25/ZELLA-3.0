import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from '@/theme';

interface DonutProps {
  parts: { value: number; color: string }[];
  accessibilityLabel: string;
  size?: number;
  /** What goes in the middle, e.g. the total. */
  children?: ReactNode;
}

const STROKE = 10;
/** Points between two parts. */
const GAP = 3;

/** Parts of a whole. The names and values must be written next to it. */
export function Donut({ parts, accessibilityLabel, size = 124, children }: DonutProps) {
  const { colors } = useTheme();
  const shown = parts.filter(({ value }) => value > 0);
  const total = shown.reduce((sum, { value }) => sum + value, 0);
  const r = (size - STROKE) / 2;
  const length = 2 * Math.PI * r;
  const gap = shown.length > 1 ? GAP : 0;
  const circle = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: STROKE };
  const lengths = shown.map(({ value }) => (value / total) * length);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.root, { width: size, height: size }]}
    >
      <Svg width={size} height={size} style={styles.circle}>
        {shown.length === 0 ? <Circle {...circle} stroke={colors.track} /> : null}
        {shown.map(({ color }, i) => {
          const start = lengths.slice(0, i).reduce((sum, part) => sum + part, 0);
          const visible = Math.max(1, lengths[i] - gap);
          return (
            <Circle
              key={i}
              {...circle}
              stroke={color}
              strokeDasharray={[visible, length - visible]}
              strokeDashoffset={-start}
            />
          );
        })}
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
});
