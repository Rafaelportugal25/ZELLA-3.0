import { differenceInCalendarMonths, getDaysInMonth, isSameDay, startOfMonth } from 'date-fns';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, MonthGrid, Skeleton, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { usePlanDays } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { doneMinutes, hoursText } from '@/lib/plan';
import { radius, space, useTheme } from '@/theme';
import type { PlanDay } from '@/types/models';

import { LoadError } from '../LoadError';
import { WorkoutCard } from './WorkoutCard';

const t = copy.plan;
/** How far the arrows go: the history of the demo, then a season ahead. */
const RANGE = { past: -2, future: 6 };

/** The month in dots: color for the sport, shape for what happened. */
export function MonthView() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [selected, setSelected] = useState(() => new Date());
  const query = usePlanDays(month.toISOString(), getDaysInMonth(month));
  const days = query.data;
  const dayOf = (date: Date) => days?.find((day) => isSameDay(new Date(day.date), date));
  const open = dayOf(selected);

  if (query.isError) {
    return (
      <Card>
        <LoadError onRetry={() => query.refetch()} />
      </Card>
    );
  }
  const done = days?.filter((day) => day.status === 'done') ?? [];
  const minutes = done.reduce((sum, day) => sum + doneMinutes(day), 0);
  const change = (next: Date) => {
    const distance = differenceInCalendarMonths(next, new Date());
    if (distance < RANGE.past || distance > RANGE.future) return;
    setMonth(next);
    setSelected(distance === 0 ? new Date() : next);
  };
  return (
    <>
      <Card style={styles.card}>
        <MonthGrid
          id="plan-month"
          month={month}
          onMonth={change}
          selected={selected}
          onSelect={setSelected}
          isAvailable={() => days !== undefined}
          labelFor={(date) => {
            const day = dayOf(date);
            if (!day) return formatDay(date);
            const title = day.trained?.title ?? day.workout?.title;
            return [formatDay(date), title, t.status[day.status]].filter(Boolean).join(', ');
          }}
          marks={(date) => {
            const day = dayOf(date);
            return day ? <Mark day={day} /> : null;
          }}
        />
        <View style={styles.legend}>
          {(['done', 'planned', 'missed'] as const).map((status) => (
            <View key={status} style={styles.legendItem}>
              <Shape status={status} />
              <Text variant="caption" color="muted">
                {t.month.legend[status]}
              </Text>
            </View>
          ))}
        </View>
        {done.length > 0 ? (
          <Text variant="h3" align="center" style={styles.small} testID="plan-month-summary">
            {t.month.summary(done.length, hoursText(minutes))}
          </Text>
        ) : null}
      </Card>
      {open ? <WorkoutCard day={open} /> : <Skeleton height={280} round={radius.card} />}
    </>
  );
}

function Mark({ day }: { day: PlanDay }) {
  const sport = day.trained?.sport ?? day.workout?.sport;
  if (day.status === 'rest' || !sport) return null;
  return <Shape status={day.status} color={sports[sport].color} />;
}

/** Full when done, hollow when planned, a red bar when missed: not by color alone. */
function Shape({ status, color }: { status: 'done' | 'planned' | 'missed'; color?: string }) {
  const { colors } = useTheme();
  if (status === 'missed') return <View style={[styles.bar, { backgroundColor: colors.bad }]} />;
  const tone = color ?? colors.muted;
  return (
    <View
      style={[
        styles.dot,
        { borderColor: tone, backgroundColor: status === 'done' ? tone : 'transparent' },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  legend: { flexDirection: 'row', gap: space.lg, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  small: { fontSize: 14, lineHeight: 20 },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1.5 },
  bar: { width: 10, height: 3, borderRadius: 2 },
});
