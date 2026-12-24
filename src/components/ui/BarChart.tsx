import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { Grow } from './Grow';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface Bar {
  label: string;
  value: number;
  /** Read by screen readers, e.g. "sáb, 18 de out: 55 min". */
  description: string;
  /** Drawn hollow: a value that has not happened yet. */
  isPlanned?: boolean;
}

interface BarChartProps {
  bars: Bar[];
  selected: number;
  onSelect: (index: number) => void;
  format: (value: number) => string;
  accessibilityLabel: string;
  height?: number;
}

const VALUE_HEIGHT = 24;

/** Thin rounded bars. The selected one is colored and carries its value on top. */
export function BarChart({
  bars,
  selected,
  onSelect,
  format,
  accessibilityLabel,
  height = 150,
}: BarChartProps) {
  const { colors } = useTheme();
  const top = Math.max(...bars.map((bar) => bar.value), 1);
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.root}>
      {bars.map(({ label, value, description, isPlanned }, i) => {
        const isSelected = i === selected;
        return (
          <PressableScale
            key={i}
            onPress={() => onSelect(i)}
            accessibilityLabel={description}
            accessibilityState={{ selected: isSelected }}
            aria-pressed={isSelected}
            testID={`bar-${i}`}
            style={styles.column}
          >
            <View style={[styles.slot, { height: height + VALUE_HEIGHT }]}>
              {isSelected ? (
                <View style={styles.value}>
                  <Text variant="metricSm" align="center" numberOfLines={1} style={styles.amount}>
                    {format(value)}
                  </Text>
                </View>
              ) : null}
              <Grow
                height={Math.max(8, (value / top) * height)}
                style={[
                  styles.bar,
                  isSelected
                    ? { backgroundColor: colors.blue, borderColor: colors.blue }
                    : isPlanned || value === 0
                      ? { backgroundColor: colors.track, borderColor: colors.track }
                      : { backgroundColor: colors.compare, borderColor: colors.compare },
                ]}
              />
            </View>
            <Text
              variant="callout"
              color={isSelected ? 'ink' : 'muted'}
              align="center"
              maxFontSizeMultiplier={1.2}
            >
              {label}
            </Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: space.sm },
  column: { flex: 1, gap: space.sm },
  slot: { justifyContent: 'flex-end' },
  // Wider than its bar, so "1 h 25" fits over a thin one.
  value: { marginHorizontal: -space.lg, height: VALUE_HEIGHT },
  amount: { fontSize: 18, lineHeight: 20 },
  bar: {
    width: '100%',
    maxWidth: 12,
    alignSelf: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
