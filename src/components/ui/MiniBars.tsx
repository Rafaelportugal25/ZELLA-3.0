import { StyleSheet, View } from 'react-native';

import { formatNumber } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';

import { Grow } from './Grow';
import { Text } from './Text';

interface MiniBarsProps {
  values: number[];
  labels: readonly string[];
  /** The only colored bar. */
  active: number;
  accessibilityLabel: string;
  height?: number;
}

/** Small vertical bars, e.g. one per weekday. Empty days keep a dot, so the week stays readable. */
export function MiniBars({
  values,
  labels,
  active,
  accessibilityLabel,
  height = 40,
}: MiniBarsProps) {
  const { colors } = useTheme();
  const top = Math.max(...values, 1);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${accessibilityLabel}: ${values.map((v) => formatNumber(v)).join(', ')}`}
      style={styles.root}
    >
      {values.map((value, i) => (
        <View key={i} style={styles.column}>
          <View style={[styles.slot, { height }]}>
            <Grow
              height={Math.max(6, (value / top) * height)}
              style={{
                width: 6,
                alignSelf: 'center',
                borderRadius: radius.pill,
                backgroundColor:
                  i === active ? colors.blue : value > 0 ? colors.compare : colors.track,
              }}
            />
          </View>
          <Text
            variant="callout"
            color={i === active ? 'ink' : 'muted'}
            align="center"
            maxFontSizeMultiplier={1.2}
            style={styles.label}
          >
            {labels[i]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: space.xs },
  column: { flex: 1, gap: space.xs },
  slot: { justifyContent: 'flex-end', paddingHorizontal: 2 },
  label: { fontSize: 10, lineHeight: 12 },
});
