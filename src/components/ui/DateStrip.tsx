import { isSameDay } from 'date-fns';
import { ScrollView, StyleSheet, View } from 'react-native';

import { formatDay, shortWeekday } from '@/lib/dates';
import { layout, radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface DateStripProps {
  days: Date[];
  value: Date | null;
  /** Tapping the selected day clears it. */
  onChange: (day: Date | null) => void;
  /** Days with something in them. The others cannot be chosen. */
  isAvailable: (day: Date) => boolean;
  accessibilityLabel: string;
}

/** Big blocks, one per day, in a row that runs edge to edge. */
export function DateStrip({
  days,
  value,
  onChange,
  isAvailable,
  accessibilityLabel,
}: DateStripProps) {
  const { colors } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      {days.map((day, i) => {
        const selected = value !== null && isSameDay(day, value);
        const disabled = !selected && !isAvailable(day);
        const tone = selected ? 'onSolid' : 'ink';
        return (
          <PressableScale
            key={day.toDateString()}
            onPress={() => onChange(selected ? null : day)}
            disabled={disabled}
            accessibilityLabel={formatDay(day)}
            accessibilityState={{ selected, disabled }}
            aria-pressed={selected}
            testID={`date-${i}`}
            style={[
              styles.block,
              {
                backgroundColor: selected ? colors.solid : colors.surface,
                borderColor: selected ? colors.solid : colors.line,
              },
              disabled ? styles.disabled : null,
            ]}
          >
            <Text variant="stat" color={tone}>
              {day.getDate()}
            </Text>
            <Text variant="caption" color={selected ? 'onSolid' : 'muted'}>
              {shortWeekday(day)}
            </Text>
            <View
              style={[
                styles.dot,
                disabled ? null : { backgroundColor: selected ? colors.onSolid : colors.brand },
              ]}
            />
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  row: { paddingHorizontal: layout.gutter, gap: space.sm },
  block: {
    width: 64,
    height: 84,
    borderRadius: radius.inner,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 2 },
  disabled: { opacity: 0.4 },
});
