import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion, radius, useTheme, type Palette } from '@/theme';

interface ProgressBarProps {
  /** 0 to 1. */
  value: number;
  /** Where the animation starts. */
  from?: number;
  /** Read by screen readers, e.g. "Passo 2 de 6". */
  label: string;
  color?: keyof Palette;
  durationMs?: number;
}

export function ProgressBar({
  value,
  from = 0,
  label,
  color = 'brand',
  durationMs = motion.countMs,
}: ProgressBarProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const progress = useSharedValue(reduced ? value : from);

  useEffect(() => {
    progress.set(reduced ? value : withTiming(value, { duration: durationMs }));
  }, [durationMs, progress, reduced, value]);

  const fill = useAnimatedStyle(() => ({ width: `${progress.get() * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      style={[styles.track, { backgroundColor: colors.track }]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: colors[color] }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.pill },
});
