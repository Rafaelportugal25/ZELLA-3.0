import { useEffect } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { formatNumber } from '@/lib/format';
import { motion, numberMaxScale, typography, useTheme, type Palette } from '@/theme';

import { Text } from './Text';

const AnimatedInput = Animated.createAnimatedComponent(TextInput);

interface CountUpProps {
  value: number;
  decimals?: number;
  variant?: 'metricXl' | 'metric' | 'metricSm';
  color?: keyof Palette;
}

/**
 * Number that counts up to its value on the UI thread, with no per-frame setState.
 * An invisible Text sets the size and is what screen readers get; the input on top only paints.
 */
export function CountUp({ value, decimals = 0, variant = 'metric', color = 'ink' }: CountUpProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const current = useSharedValue(reduced ? value : 0);

  useEffect(() => {
    current.set(
      reduced
        ? value
        : withTiming(value, { duration: motion.countMs, easing: Easing.out(Easing.cubic) }),
    );
  }, [current, reduced, value]);

  const animatedProps = useAnimatedProps(() => {
    const text = formatNumber(current.get(), decimals);
    return { text, defaultValue: text };
  });

  return (
    <View>
      <Text variant={variant} style={styles.ghost}>
        {formatNumber(value, decimals)}
      </Text>
      <AnimatedInput
        animatedProps={animatedProps}
        editable={false}
        tabIndex={-1}
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        maxFontSizeMultiplier={numberMaxScale}
        underlineColorAndroid="transparent"
        style={[typography[variant], styles.input, { color: colors[color] }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  ghost: { opacity: 0 },
  input: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '100%',
    padding: 0,
    pointerEvents: 'none',
  },
});
