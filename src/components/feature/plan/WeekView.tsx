import { isSameDay } from 'date-fns';
import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { BarChart, Card, PressableScale, Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { formatDay, shortWeekday } from '@/lib/dates';
import { doneMinutes, hoursText, minutesOf, shortLine, weekLoad } from '@/lib/plan';
import { space, useTheme } from '@/theme';
import type { PlanDay, PlanPhase } from '@/types/models';

import { SportMark } from './WorkoutCard';

const t = copy.plan;
const STAGES: PlanPhase[] = ['base', 'build', 'peak', 'taper'];

interface WeekViewProps {
  days: PlanDay[];
  isPro: boolean;
  onOpen: (day: Date) => void;
}

/** The stage of the plan, the load of the week and its seven days. */
export function WeekView({ days, isPro, onOpen }: WeekViewProps) {
  const { colors } = useTheme();
  return (
    <>
      <Load days={days} />
      <Stage days={days} isPro={isPro} />
      <Card style={styles.list} testID="plan-days">
        {days.map((day, i) => {
          const date = new Date(day.date);
          const isToday = isSameDay(date, new Date());
          const status = t.status[day.status];
          const title = day.trained?.title ?? day.workout?.title ?? t.rest;
          const line = day.trained
            ? hoursText(day.trained.minutes)
            : day.workout
              ? `${hoursText(minutesOf(day.workout))} · ${copy.day.zone(day.workout.zone)}`
              : null;
          return (
            <PressableScale
              key={day.date}
              onPress={() => onOpen(date)}
              accessibilityLabel={[formatDay(date), title, line, status].filter(Boolean).join('. ')}
              testID={`plan-day-${i}`}
              style={[
                styles.row,
                i > 0 ? { borderTopWidth: 1, borderTopColor: colors.line } : null,
              ]}
            >
              <View style={styles.date}>
                <Text variant="callout" color={isToday ? 'blueText' : 'muted'}>
                  {isToday ? t.today : shortWeekday(date)}
                </Text>
                <Text variant="metricSm">{date.getDate()}</Text>
              </View>
              <SportMark day={day} size={36} />
              <View style={styles.flex}>
                <Text variant="headline" numberOfLines={1} style={styles.small}>
                  {title}
                </Text>
                {line ? (
                  <Text variant="callout" color="muted" numberOfLines={1}>
                    {line}
                  </Text>
                ) : null}
              </View>
              {day.status === 'done' || day.status === 'missed' ? (
                <Text variant="callout" color={day.status === 'done' ? 'blueText' : 'danger'}>
                  {status}
                </Text>
              ) : null}
              <ChevronRight size={16} color={colors.muted} strokeWidth={2} />
            </PressableScale>
          );
        })}
      </Card>
    </>
  );
}

function Load({ days }: { days: PlanDay[] }) {
  const today = days.findIndex((day) => isSameDay(new Date(day.date), new Date()));
  const [selected, setSelected] = useState(Math.max(0, today));
  const { done, planned } = weekLoad(days);
  // The past shows what was done; from today on, what is planned until it is done.
  const values = days.map((day, i) =>
    i < today || day.status === 'done' ? doneMinutes(day) : minutesOf(day.workout),
  );
  return (
    <Card style={styles.card} testID="plan-load">
      <View>
        <Text variant="label" color="subtle">
          {t.load.title}
        </Text>
        <Text variant="metric" testID="plan-load-summary">
          {t.load.summary(hoursText(done), hoursText(planned))}
        </Text>
      </View>
      <BarChart
        bars={days.map((day, i) => ({
          label: shortWeekday(new Date(day.date)),
          value: values[i],
          description: `${formatDay(day.date)}: ${hoursText(values[i])}, ${t.status[day.status]}`,
          isPlanned: day.status !== 'done',
        }))}
        selected={selected}
        onSelect={setSelected}
        format={hoursText}
        accessibilityLabel={t.load.chart}
      />
      <Text variant="callout" color="muted" align="center" testID="plan-load-day">
        {days[selected].trained?.title ?? shortLine(days[selected].workout)}
      </Text>
    </Card>
  );
}

/** Where the plan is on the way to the race. The free week has no stages. */
function Stage({ days, isPro }: { days: PlanDay[]; isPro: boolean }) {
  const { colors } = useTheme();
  const day = days.find((d) => isSameDay(new Date(d.date), new Date())) ?? days[0];
  const { name, text } = isPro ? t.stages[day.phase] : t.model;
  const at = STAGES.indexOf(day.phase);
  return (
    <Card style={styles.stage} testID="plan-stage">
      <Text variant="label" color="subtle">
        {t.stage}
      </Text>
      <Text variant="headline" accessibilityRole="header">
        {name}
      </Text>
      <Text color="muted" style={styles.small}>
        {isPro && day.isLight ? `${t.light}. ${text}` : text}
      </Text>
      {isPro && at >= 0 ? (
        <View aria-hidden style={styles.stages}>
          {STAGES.map((stage, i) => (
            <View key={stage} style={styles.flex}>
              <View
                style={[styles.step, { backgroundColor: i <= at ? colors.blue : colors.track }]}
              />
              <Text
                variant="callout"
                color={i === at ? 'ink' : 'muted'}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
              >
                {t.stages[stage].name}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.lg },
  stage: { gap: space.xs },
  stages: { flexDirection: 'row', gap: space.xs, marginTop: space.sm },
  step: { height: 6, borderRadius: 3, marginBottom: space.xs },
  list: { paddingVertical: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  date: { width: 34 },
  small: { fontSize: 14, lineHeight: 20 },
});
