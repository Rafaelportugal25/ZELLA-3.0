import { differenceInCalendarDays } from 'date-fns';
import { Check, Lock, LockOpen, Play, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Text, useToast } from '@/components/ui';
import { sports } from '@/data/sports';
import { useUpdateDay } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { hoursText, workoutLine } from '@/lib/plan';
import { radius, space, useTheme } from '@/theme';
import type { PlanDay } from '@/types/models';

const t = copy.plan;

/** Days the coach can change. */
const COACH_DAYS = 14;

/** Everything about one day: the session, its blocks and what can be done with it. */
export function WorkoutCard({ day }: { day: PlanDay }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutateAsync: update } = useUpdateDay();
  const date = new Date(day.date);
  const ahead = differenceInCalendarDays(date, new Date());
  const { workout, status, trained, locked } = day;
  const isDone = status === 'done';

  const save = (change: { isDone?: boolean; locked?: boolean }, message: string) => {
    if (change.isDone) haptic.success();
    update({ date: day.date, ...change }).then(
      () => showToast(message),
      () => showToast(copy.common.error, 'error'),
    );
  };
  const dayName =
    ahead === 0 ? t.today : ahead === 1 ? t.tomorrow : ahead < 7 ? t.weekdays[date.getDay()] : null;
  const swap = () =>
    router.push(
      dayName ? { pathname: '/coach', params: { draft: t.swapDraft(dayName) } } : '/coach',
    );

  return (
    <Card style={styles.card} testID="plan-workout">
      <Text variant="label" color="subtle">
        {ahead === 0 ? t.todayWorkout : formatDay(date)}
      </Text>
      {workout ? (
        <>
          <View style={styles.titleRow}>
            <SportMark day={day} />
            <View style={styles.flex}>
              <Text variant="title" style={styles.title} testID="plan-title">
                {workout.title}
              </Text>
              <Text color="muted" style={styles.small} testID="plan-line">
                {workoutLine(workout)}
              </Text>
            </View>
          </View>
          <Zones zone={workout.zone} />
          <View>
            {workout.blocks.map(({ phase, text, minutes }, i) => (
              <View
                key={phase}
                style={[
                  styles.block,
                  i > 0 ? { borderTopWidth: 1, borderTopColor: colors.line } : null,
                ]}
              >
                <View style={styles.flex}>
                  <Text variant="callout" color="muted">
                    {t.phases[phase]}
                  </Text>
                  <Text variant="headline" style={styles.blockText}>
                    {text}
                  </Text>
                </View>
                <Text variant="metricSm">{hoursText(minutes)}</Text>
              </View>
            ))}
          </View>
          <Text color="muted" style={styles.small} testID="plan-why">
            {workout.why}
          </Text>
        </>
      ) : (
        <>
          <Text variant="title" style={styles.title} testID="plan-title">
            {trained?.title ?? copy.day.rest.title}
          </Text>
          {trained ? null : <Text color="muted">{copy.day.rest.text}</Text>}
        </>
      )}
      {day.isChanged && !isDone ? (
        <Text variant="callout" color="blueText">
          {t.changed}
        </Text>
      ) : null}
      {locked && !isDone ? (
        <Text variant="callout" color="muted" testID="plan-locked">
          {t.locked}
        </Text>
      ) : null}
      {isDone ? (
        <View style={styles.done}>
          <Text variant="headline" color="blueText" testID="plan-done">
            {t.done}
          </Text>
          {trained && workout ? (
            <Text color="muted" style={styles.small}>
              {t.trained(trained.title, hoursText(trained.minutes))}
            </Text>
          ) : null}
        </View>
      ) : status === 'missed' ? (
        <Text color="muted" style={styles.small}>
          {t.missed}
        </Text>
      ) : null}

      <View style={styles.buttons}>
        {trained ? (
          <Button
            size="sm"
            variant="secondary"
            label={t.seeActivity}
            testID="plan-activity"
            onPress={() => router.push(`/activity/${trained.activityId}`)}
          />
        ) : isDone ? (
          <Button
            size="sm"
            variant="secondary"
            label={t.unmark}
            testID="plan-unmark"
            onPress={() => save({ isDone: false }, t.toasts.undone)}
          />
        ) : workout ? (
          <>
            {ahead === 0 ? (
              <Button
                variant="primary"
                size="sm"
                icon={Play}
                label={t.start}
                testID="plan-start"
                onPress={() =>
                  router.push({
                    pathname: '/activity/live',
                    params: { sport: workout.sport, title: workout.title },
                  })
                }
              />
            ) : null}
            {ahead <= 0 ? (
              <Button
                size="sm"
                variant="secondary"
                icon={Check}
                label={t.markDone}
                testID="plan-mark"
                onPress={() => save({ isDone: true }, t.toasts.done)}
              />
            ) : null}
            {ahead >= 0 && ahead < COACH_DAYS && !locked ? (
              <Button
                size="sm"
                variant="secondary"
                icon={RefreshCw}
                label={t.swap}
                testID="plan-swap"
                onPress={swap}
              />
            ) : null}
            {ahead >= 0 ? (
              <Button
                size="sm"
                variant="secondary"
                icon={locked ? LockOpen : Lock}
                label={locked ? t.unlock : t.lock}
                testID="plan-lock"
                onPress={() =>
                  save({ locked: !locked }, locked ? t.toasts.unlocked : t.toasts.locked)
                }
              />
            ) : null}
          </>
        ) : null}
      </View>
    </Card>
  );
}

/** Icon of the sport in its color. */
export function SportMark({ day, size = 44 }: { day: PlanDay; size?: number }) {
  const { colors } = useTheme();
  const id = day.workout?.sport ?? day.trained?.sport;
  const sport = id && sports[id];
  const Icon = sport?.icon;
  return (
    <View
      style={[
        styles.mark,
        { width: size, height: size, backgroundColor: sport ? `${sport.color}2E` : colors.track },
      ]}
    >
      {Icon ? <Icon size={size * 0.45} color={colors.ink} strokeWidth={1.75} /> : null}
    </View>
  );
}

/** Five steps; the zone of the session fills them. */
function Zones({ zone }: { zone: number }) {
  const { colors } = useTheme();
  const fill = zone >= 4 ? colors.danger : zone === 3 ? colors.muted : colors.blue;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={t.intensity(zone)}
      style={styles.zones}
    >
      {[1, 2, 3, 4, 5].map((step) => (
        <View
          key={step}
          style={[styles.zone, { backgroundColor: step <= zone ? fill : colors.track }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md, padding: space.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  title: { fontSize: 24, lineHeight: 29 },
  small: { fontSize: 14, lineHeight: 20 },
  mark: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  zones: { flexDirection: 'row', gap: space.xs },
  zone: { flex: 1, height: 6, borderRadius: 3 },
  block: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  blockText: { fontSize: 14, lineHeight: 20 },
  done: { gap: space.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
