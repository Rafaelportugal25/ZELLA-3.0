import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { copy } from '@/lib/copy';
import { fonts, radius, space, useTheme } from '@/theme';

import { Delta } from './Delta';
import { Text } from './Text';

export interface TickerItem {
  id: string;
  label: string;
  value: string;
  change?: { text: string; direction: 'up' | 'down'; isGood: boolean };
}

interface TickerProps {
  items: TickerItem[];
  accessibilityLabel: string;
}

const describe = ({ label, value, change }: TickerItem) =>
  [label, value, change && `${change.direction === 'up' ? '+' : '−'}${change.text}`]
    .filter(Boolean)
    .join(' ');

/** Points per second. */
const SPEED = 36;

/** Endless strip of results. Touching holds it still. With "reduce motion" it scrolls by hand. */
export function Ticker({ items, accessibilityLabel }: TickerProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [length, setLength] = useState(0);
  const [held, setHeld] = useState(false);
  const x = useSharedValue(0);

  useEffect(() => {
    if (reduced || held || length === 0) return;
    const lap = (distance: number) => ({
      duration: (distance / SPEED) * 1000,
      easing: Easing.linear,
    });
    // Finishes the current lap first, so it goes on from where it was held.
    x.set(
      withSequence(
        withTiming(-length, lap(length + x.get())),
        withTiming(0, { duration: 0 }),
        withRepeat(withTiming(-length, lap(length)), -1),
      ),
    );
    return () => cancelAnimation(x);
  }, [held, length, reduced, x]);

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const row = (
    <View
      style={styles.row}
      onLayout={(event) => setLength(event.nativeEvent.layout.width)}
      testID="ticker-row"
    >
      {items.map((item) => (
        <View key={item.id} style={styles.item}>
          <Text variant="headline" style={styles.label}>
            {item.label}
          </Text>
          <Text variant="callout" color="muted">
            {item.value}
          </Text>
          {item.change ? <Delta {...item.change} /> : null}
          <View style={[styles.dot, { backgroundColor: colors.line }]} />
        </View>
      ))}
    </View>
  );
  const box = [styles.box, { backgroundColor: colors.surface, borderColor: colors.line }];

  if (reduced) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={accessibilityLabel}
        style={box}
      >
        {row}
      </ScrollView>
    );
  }
  return (
    <Pressable
      testID="ticker"
      accessibilityRole="button"
      accessibilityLabel={`${accessibilityLabel}. ${items.map(describe).join('. ')}`}
      accessibilityHint={copy.pulse.tickerHint}
      accessibilityState={{ selected: held }}
      onPress={() => setHeld((now) => !now)}
      style={box}
    >
      <Animated.View style={[styles.strip, style]}>
        {row}
        <View aria-hidden style={styles.copy}>
          {row}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    height: 44,
    flexGrow: 0,
    borderRadius: radius.md,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  strip: { flexDirection: 'row', alignSelf: 'flex-start' },
  copy: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', height: 42 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: space.md },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  dot: { width: 4, height: 4, borderRadius: 2, marginLeft: 6 },
});
