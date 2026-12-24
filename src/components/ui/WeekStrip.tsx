import { isSameDay } from 'date-fns';
import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { formatDay, shortWeekday } from '@/lib/dates';
import { fonts, layout, radius, space, useTheme } from '@/theme';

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

/** One circle per day: done is full with a check, missed has an outline, today is blue. */
export function WeekStrip({ days, value, onChange, accessibilityLabel }: WeekStripProps) {
  const { colors } = useTheme();
  const now = new Date();
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.row}>
      {days.map(({ date, status }, i) => {
        const isToday = isSameDay(date, now);
        const selected = isSameDay(date, value);
        const isDone = status === 'done';
        // Done is full, today is blue, missed is only an outline: the state is also in the label.
        const background = isToday
          ? colors.blue
          : isDone
            ? colors.ink
            : status === 'planned'
              ? colors.surface2
              : 'transparent';
        const border = status === 'missed' ? colors.muted : 'transparent';
        const tone = isToday ? 'onBlue' : isDone ? 'bg' : status === 'rest' ? 'muted' : 'ink';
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
            <Text variant="label" color={selected ? 'ink' : 'subtle'} maxFontSizeMultiplier={1.2}>
              {shortWeekday(date)}
            </Text>
            <View style={[styles.circle, { backgroundColor: background, borderColor: border }]}>
              {isDone ? (
                <Check size={18} color={colors[tone]} strokeWidth={2.5} />
              ) : (
                <Text
                  variant="callout"
                  color={tone}
                  maxFontSizeMultiplier={1.2}
                  style={styles.number}
                >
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
  number: { fontSize: 15, fontFamily: fonts.tight, fontVariant: ['tabular-nums'] },
  mark: { width: 4, height: 4, borderRadius: 2 },
});
