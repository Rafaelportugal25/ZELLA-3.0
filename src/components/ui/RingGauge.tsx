import { useEffect, useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { recoveryBand } from '@/lib/day';
import { motion, useTheme } from '@/theme';

import { CountUp } from './CountUp';
import { Text } from './Text';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface RingGaugeProps {
  /** 0 to 100. The color follows the recovery bands. */
  value: number;
  size?: number;
  accessibilityLabel: string;
}

export function RingGauge({ value, size = 112, accessibilityLabel }: RingGaugeProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const id = useId().replace(/\W/g, '');
  const isLarge = size >= 112;
  const stroke = Math.round(size * 0.09);
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const progress = useSharedValue(reduced ? value / 100 : 0);

  useEffect(() => {
    progress.set(
      withTiming(value / 100, { duration: motion.countMs, easing: Easing.out(Easing.cubic) }),
    );
  }, [progress, value]);

  const arc = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - progress.get()) }));
  const color = colors[recoveryBand(value)];
  const circle = { cx: size / 2, cy: size / 2, r, fill: 'none', strokeWidth: stroke };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.root, { width: size, height: size }]}
    >
      <Svg width={size} height={size} style={styles.ring}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="1" x2="1" y2="0">
            <Stop offset="0" stopColor={color} stopOpacity="0.55" />
            <Stop offset="0.6" stopColor={color} />
          </LinearGradient>
        </Defs>
        <Circle {...circle} stroke={colors.track} />
        <AnimatedCircle
          {...circle}
          animatedProps={arc}
          stroke={`url(#${id})`}
          strokeLinecap="round"
          strokeDasharray={length}
        />
      </Svg>
      <View style={styles.value}>
        <CountUp value={value} variant={isLarge ? 'display' : 'stat'} />
        <Text variant="h3" color="muted" style={[styles.unit, isLarge ? styles.unitLarge : null]}>
          %
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
  value: { flexDirection: 'row', alignItems: 'flex-end' },
  unit: { fontSize: 14, lineHeight: 22 },
  unitLarge: { lineHeight: 32 },
});
