import { addMonths, isSameDay } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { monthTitle } from '@/lib/dates';
import { monthWeeks } from '@/lib/events';
import { layout, radius, space, useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

const t = copy.agenda;

interface MonthGridProps {
  /** Start of the testIDs: `<id>-title` and `<id>-day`. */
  id: string;
  month: Date;
  onMonth: (month: Date) => void;
  selected: Date | null;
  onSelect: (day: Date) => void;
  /** Days with something to show. The others cannot be chosen. */
  isAvailable: (day: Date) => boolean;
  /** Read by screen readers, e.g. "sáb, 18 de out, 2 eventos". */
  labelFor: (day: Date) => string;
  /** Small marks under the number. */
  marks: (day: Date) => ReactNode;
}

/** A month, Monday first, with arrows to change it. */
export function MonthGrid({
  id,
  month,
  onMonth,
  selected,
  onSelect,
  isAvailable,
  labelFor,
  marks,
}: MonthGridProps) {
  const { colors } = useTheme();
  const today = new Date();
  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <IconButton
          icon={ChevronLeft}
          label={t.previous}
          testID="month-previous"
          onPress={() => onMonth(addMonths(month, -1))}
        />
        <Text
          variant="headline"
          accessibilityRole="header"
          testID={`${id}-title`}
          accessibilityLiveRegion="polite"
        >
          {monthTitle(month)}
        </Text>
        <IconButton
          icon={ChevronRight}
          label={t.next}
          testID="month-next"
          onPress={() => onMonth(addMonths(month, 1))}
        />
      </View>
      <View aria-hidden style={styles.week}>
        {t.weekdays.map((name, i) => (
          <View key={i} style={styles.weekday}>
            <Text variant="callout" color="muted">
              {name}
            </Text>
          </View>
        ))}
      </View>
      {monthWeeks(month).map((week, w) => (
        <View key={w} style={styles.week}>
          {week.map((day, d) => {
            if (!day) return <View key={d} style={styles.cell} />;
            const available = isAvailable(day);
            const isSelected = selected !== null && isSameDay(day, selected);
            return (
              <PressableScale
                key={d}
                onPress={() => onSelect(day)}
                disabled={!available}
                accessibilityLabel={labelFor(day)}
                accessibilityState={{ selected: isSelected, disabled: !available }}
                aria-pressed={isSelected}
                testID={available ? `${id}-day` : undefined}
                style={styles.cell}
              >
                <View
                  style={[
                    styles.day,
                    isSameDay(day, today) ? { borderColor: colors.blue } : null,
                    isSelected ? { backgroundColor: colors.ink, borderColor: colors.ink } : null,
                  ]}
                >
                  <Text
                    variant="headline"
                    color={isSelected ? 'bg' : available ? 'ink' : 'muted'}
                    style={styles.dayText}
                  >
                    {day.getDate()}
                  </Text>
                </View>
                <View style={styles.marks}>{marks(day)}</View>
              </PressableScale>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: space.sm,
  },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, alignItems: 'center', marginBottom: space.xs },
  cell: { flex: 1, alignItems: 'center', minHeight: layout.minTouch },
  day: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayText: { fontSize: 14, lineHeight: 18 },
  marks: { flexDirection: 'row', gap: 3, height: 8, alignItems: 'center' },
});
