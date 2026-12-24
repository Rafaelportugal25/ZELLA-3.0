import { isSameDay } from 'date-fns';
import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { formatDay, shortWeekday } from '@/lib/dates';
import { layout, radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface WeekStripDay {
  date: Date;
  status: 'done' | 'missed' | 'planned' | 'rest';
}

interface WeekStripProps {
  days: WeekStripDay[];
  value: Date;
  onChange: (day: Date) => void;
  accessibilityLabel: string;
}

/** One circle per day: done is full with a check, missed has a red outline, today is volt. */
export function WeekStrip({ days, value, onChange, accessibilityLabel }: WeekStripProps) {
  const { colors } = useTheme();
  const now = new Date();
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.row}>
      {days.map(({ date, status }, i) => {
        const isToday = isSameDay(date, now);
        const selected = isSameDay(date, value);
        const isDone = status === 'done';
        const background = isToday
          ? colors.volt
          : isDone
            ? colors.solid
            : status === 'planned'
              ? colors.track
              : 'transparent';
        const border =
          status === 'missed'
            ? colors.bad
            : background === 'transparent'
              ? colors.line
              : background;
        const tone = isToday ? 'voltInk' : isDone ? 'onSolid' : 'ink';
        return (
          <PressableScale
            key={date.toDateString()}
            onPress={() => onChange(date)}
            accessibilityLabel={[
              formatDay(date),
              isToday ? copy.plan.today : null,
              copy.plan.status[status],
            ]
              .filter(Boolean)
              .join(', ')}
            accessibilityState={{ selected }}
            aria-pressed={selected}
            testID={`week-${i}`}
            style={styles.day}
          >
            <Text variant="caption" color={selected ? 'ink' : 'muted'} maxFontSizeMultiplier={1.2}>
              {shortWeekday(date)}
            </Text>
            <View style={[styles.circle, { backgroundColor: background, borderColor: border }]}>
              {isDone ? (
                <Check size={18} color={colors[tone]} strokeWidth={2.5} />
              ) : (
                <Text variant="h3" color={tone} maxFontSizeMultiplier={1.2} style={styles.number}>
                  {date.getDate()}
                </Text>
              )}
            </View>
            <View
              style={[styles.mark, { backgroundColor: selected ? colors.ink : 'transparent' }]}
            />
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, minWidth: layout.minTouch, alignItems: 'center', gap: space.xs },
  circle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: { fontSize: 14, lineHeight: 18 },
  mark: { width: 14, height: 3, borderRadius: 2 },
});
