import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

import { layout, motion, radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface SegmentedControlProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** Longer names get more room, instead of the same for all. */
  isFitted?: boolean;
}

const INSET = 4;
/** Room around a fitted label, in letters. */
const LABEL_SPACE = 6;

/** Pill tabs with an indicator that slides to the selected one. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  isFitted = false,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const index = options.findIndex((option) => option.value === value);
  const position = useSharedValue(index);
  const shares = options.map(({ label }) => (isFitted ? label.length + LABEL_SPACE : 1));
  const total = shares.reduce((sum, share) => sum + share, 0);
  const room = Math.max(0, width - INSET * 2 - 2);
  const widths = shares.map((share) => (room * share) / total);
  const starts = widths.map((_, i) => widths.slice(0, i).reduce((sum, w) => sum + w, 0));
  const steps = options.map((_, i) => i);

  useEffect(() => {
    position.set(withSpring(index, motion.spring));
  }, [index, position]);

  const indicator = useAnimatedStyle(() => ({
    width: interpolate(position.get(), steps, widths),
    transform: [{ translateX: interpolate(position.get(), steps, starts) }],
  }));

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.root, { backgroundColor: colors.surface, borderColor: colors.line }]}
    >
      <Animated.View style={[styles.indicator, { backgroundColor: colors.solid }, indicator]} />
      {options.map((option, i) => {
        const selected = option.value === value;
        return (
          <PressableScale
            key={option.value}
            onPress={() => onChange(option.value)}
            testID={`segment-${option.value}`}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            style={[styles.segment, { flex: shares[i] }]}
          >
            <Text
              variant="h3"
              color={selected ? 'onSolid' : 'muted'}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
              style={styles.label}
            >
              {option.label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    height: layout.minTouch + INSET * 2,
    padding: INSET,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  indicator: {
    position: 'absolute',
    top: INSET,
    bottom: INSET,
    left: INSET,
    borderRadius: radius.pill,
  },
  segment: { alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 14, lineHeight: 18 },
});
