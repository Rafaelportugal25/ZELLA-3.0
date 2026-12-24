import { StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { space, useTheme } from '@/theme';

import { Text } from './Text';

interface HeatMapProps {
  /** One value per day, starting on a Monday. */
  values: number[];
  accessibilityLabel: string;
}

const ROWS = 7;
/** From this value on, the color is full. */
const FULL = 75;
const SHADES = ['4D', '99', 'FF'];

const shadeOf = (value: number) => SHADES[Math.min(2, Math.floor((value / FULL) * 2.99))];

/** Weeks side by side, one square per day: the stronger the color, the longer the workout. */
export function HeatMap({ values, accessibilityLabel }: HeatMapProps) {
  const { colors } = useTheme();
  const weeks = Array.from({ length: Math.ceil(values.length / ROWS) }, (_, week) =>
    Array.from({ length: ROWS }, (_, day) => values[week * ROWS + day]),
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.root}
    >
      <View style={styles.names}>
        {copy.agenda.weekdays.map((name, i) => (
          <View key={i} style={styles.name}>
            {i % 2 === 0 ? (
              <Text variant="caption" color="muted" maxFontSizeMultiplier={1} style={styles.letter}>
                {name}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((value, d) => (
            <View
              key={d}
              style={[
                styles.day,
                value === undefined
                  ? null
                  : {
                      backgroundColor:
                        value > 0 ? `${colors.brand}${shadeOf(value)}` : colors.track,
                    },
              ]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: space.xs },
  names: { gap: space.xs, width: 16 },
  name: { flex: 1, justifyContent: 'center' },
  letter: { fontSize: 10, lineHeight: 12 },
  week: { flex: 1, gap: space.xs },
  day: { aspectRatio: 1, borderRadius: 5 },
});
