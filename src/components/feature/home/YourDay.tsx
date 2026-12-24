import { differenceInCalendarDays, isSameDay } from 'date-fns';
import { Flame, Flag, Play } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  AvatarStack,
  Button,
  Card,
  MiniBars,
  ProGate,
  RingGauge,
  Skeleton,
  Text,
} from '@/components/ui';
import { sports } from '@/data/sports';
import {
  useActivities,
  useEvent,
  useHealth,
  useIsPro,
  useMe,
  useRetryFailed,
  useStreak,
  useWeek,
} from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { recoveryBand, weekMinutes } from '@/lib/day';
import { formatDay } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';

import { LoadError } from '../LoadError';

const t = copy.day;

/** "Seu dia": recovery, today's workout, streak and the next race. */
export function YourDay() {
  return (
    <View style={styles.grid}>
      <Recovery />
      <TodayWorkout />
      <View style={styles.pair}>
        <Streak />
        <NextRace />
      </View>
    </View>
  );
}

// As tall as the cards they stand for, so nothing jumps under the finger when the data arrives.
const Loading = ({ height }: { height: number }) => (
  <Skeleton height={height} round={radius.card} />
);

/** The small tiles have no room for the full error. */
function TileError({ title }: { title: string }) {
  const retry = useRetryFailed();
  return (
    <Card style={[styles.half, styles.tile]}>
      <Text variant="overline" color="muted">
        {title}
      </Text>
      <Text variant="h3">{copy.common.errorTitle}</Text>
      <Button size="sm" variant="outline" label={copy.common.retry} onPress={() => void retry()} />
    </Card>
  );
}

function Recovery() {
  const router = useAppRouter();
  const isPro = useIsPro();
  const retry = useRetryFailed();
  const health = useHealth(1);
  const day = useWeek().data?.find((d) => isSameDay(new Date(d.date), new Date()));
  if (health.isError) {
    return (
      <Card>
        <LoadError onRetry={() => void retry()} />
      </Card>
    );
  }
  if (!health.data) return <Loading height={192} />;

  const today = health.data.at(-1);
  if (!today) {
    return (
      <Card style={styles.connect} testID="day-recovery">
        <Text variant="h2">{t.noDevice.title}</Text>
        <Text color="muted">{t.noDevice.text}</Text>
        <Button
          size="sm"
          variant="dark"
          label={t.noDevice.cta}
          testID="day-connect"
          onPress={() => router.push('/devices')}
        />
      </Card>
    );
  }
  const band = recoveryBand(today.recovery);
  return (
    <Card style={styles.recovery} testID="day-recovery">
      <RingGauge
        value={today.recovery}
        accessibilityLabel={`${t.recovery}: ${today.recovery}%. ${t.bands[band]}`}
      />
      <View style={styles.recoveryText}>
        <Text variant="overline" color="muted">
          {t.recovery}
        </Text>
        <Text variant="h2">{t.bands[band]}</Text>
        <ProGate
          isPro={isPro}
          feature="recovery_advice"
          preview={
            <Text color="muted" style={styles.small}>
              {copy.pro.sample}
            </Text>
          }
        >
          <Text color="muted" style={styles.small}>
            {day?.workout?.why ?? t.rest.text}
          </Text>
        </ProGate>
      </View>
    </Card>
  );
}

function TodayWorkout() {
  const router = useAppRouter();
  const retry = useRetryFailed();
  const week = useWeek();
  if (week.isError) {
    return (
      <Card>
        <LoadError onRetry={() => void retry()} />
      </Card>
    );
  }
  if (!week.data) return <Loading height={154} />;

  const now = new Date();
  const day = week.data.find((d) => isSameDay(new Date(d.date), now));
  const workout = day?.workout;
  const isDone = day?.status === 'done';
  const minutes = workout?.blocks.reduce((sum, block) => sum + block.minutes, 0) ?? 0;
  return (
    <Card style={styles.workout} testID="day-workout">
      <Text variant="overline" color="muted">
        {t.today}
      </Text>
      <Text variant="h2">{workout?.title ?? t.rest.title}</Text>
      <Text color="muted" style={styles.small}>
        {workout
          ? [sports[workout.sport].name, t.minutes(minutes), t.zone(workout.zone)].join(' · ')
          : t.rest.text}
      </Text>
      {isDone ? (
        <Text variant="h3" color="goodText">
          {t.done}
        </Text>
      ) : null}
      <View style={styles.buttons}>
        {workout && !isDone ? (
          <Button
            size="sm"
            icon={Play}
            label={t.start}
            testID="day-start"
            onPress={() =>
              router.push({
                pathname: '/activity/live',
                params: { sport: workout.sport, title: workout.title },
              })
            }
          />
        ) : null}
        <Button
          size="sm"
          variant="outline"
          label={t.seePlan}
          testID="day-plan"
          onPress={() => router.navigate('/plan')}
        />
      </View>
    </Card>
  );
}

function Streak() {
  const { colors } = useTheme();
  const { data: streak, isError } = useStreak();
  const { data: activities, isError: noActivities } = useActivities('me');
  if (isError || noActivities) return <TileError title={t.streak} />;
  if (streak === undefined || !activities) {
    return (
      <View style={styles.half}>
        <Loading height={156} />
      </View>
    );
  }
  const { minutes, today } = weekMinutes(activities, new Date());
  return (
    <Card style={[styles.half, styles.tile]} testID="day-streak">
      <View style={styles.tileHeader}>
        <Text variant="overline" color="muted">
          {t.streak}
        </Text>
        <Flame size={16} color={colors.warnText} strokeWidth={2} />
      </View>
      <Amount value={streak} unit={t.days(streak)} />
      <MiniBars
        values={minutes}
        labels={t.weekdays}
        active={today}
        height={34}
        accessibilityLabel={t.weekLabel}
      />
    </Card>
  );
}

const Amount = ({ before, value, unit }: { before?: string; value: number; unit: string }) => (
  <View style={styles.amount}>
    {before ? (
      <Text variant="h3" color="muted" style={styles.unit}>
        {before}
      </Text>
    ) : null}
    <Text variant="stat">{formatNumber(value)}</Text>
    <Text variant="h3" color="muted" style={styles.unit}>
      {unit}
    </Text>
  </View>
);

function NextRace() {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { data: me, isError } = useMe();
  const goal = me?.goal;
  const { data: event, isError: noEvent } = useEvent(goal?.eventId);
  const date = event?.startsAt ?? goal?.date;

  if (isError || noEvent) return <TileError title={t.nextRace} />;
  if (!me || (goal?.eventId && !event)) {
    return (
      <View style={styles.half}>
        <Loading height={156} />
      </View>
    );
  }
  const days = date ? differenceInCalendarDays(new Date(date), new Date()) : -1;
  if (!date || days < 0) {
    return (
      <Card
        style={[styles.half, styles.tile]}
        accessibilityLabel={`${t.noRace.title}. ${t.noRace.text}`}
        testID="day-race"
        onPress={() => router.navigate('/events')}
      >
        <View style={styles.tileHeader}>
          <Text variant="overline" color="muted">
            {t.nextRace}
          </Text>
          <Flag size={16} color={colors.brandText} strokeWidth={2} />
        </View>
        <View style={styles.noRace}>
          <Text variant="h3">{t.noRace.title}</Text>
          <Text variant="caption" color="muted">
            {t.noRace.text}
          </Text>
        </View>
      </Card>
    );
  }
  const going = event?.connectionsGoing ?? [];
  const countdown = days === 0 ? t.raceToday : `${t.missing(days)} ${days} ${t.days(days)}`;
  const content = (
    <>
      <Text variant="overline" color="muted" numberOfLines={1}>
        {t.nextRace}
      </Text>
      {days === 0 ? (
        <Text variant="h2">{t.raceToday}</Text>
      ) : (
        <Amount before={t.missing(days)} value={days} unit={t.days(days)} />
      )}
      <View style={styles.raceName}>
        <Text variant="h3" numberOfLines={1} style={styles.small}>
          {event?.name ?? t.yourRace}
        </Text>
        {going.length > 0 ? (
          <AvatarStack people={going} max={3} />
        ) : (
          <Text variant="caption" color="muted">
            {formatDay(date)}
          </Text>
        )}
      </View>
    </>
  );
  return event ? (
    <Card
      style={[styles.half, styles.tile]}
      testID="day-race"
      accessibilityLabel={`${event.name}. ${countdown}. ${t.connectionsGoing(going.length)}`}
      onPress={() => router.push(`/event/${event.id}`)}
    >
      {content}
    </Card>
  ) : (
    <Card style={[styles.half, styles.tile]} testID="day-race">
      {content}
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { gap: space.md },
  pair: { flexDirection: 'row', gap: space.md },
  half: { flex: 1 },
  tile: { minHeight: 156, justifyContent: 'space-between' },
  tileHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  connect: { gap: space.sm },
  recovery: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  recoveryText: { flex: 1, gap: space.xs },
  small: { fontSize: 14, lineHeight: 20 },
  workout: { gap: space.xs },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.md },
  amount: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  unit: { fontSize: 14, lineHeight: 22 },
  noRace: { gap: space.xs },
  raceName: { gap: space.sm },
});
