import { differenceInCalendarDays, isSameDay } from 'date-fns';
import { Flag, Play } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import {
  AvatarStack,
  Button,
  Card,
  MetricTile,
  ProGate,
  RingGauge,
  Skeleton,
  Text,
} from '@/components/ui';
import { sports } from '@/data/sports';
import {
  useDevices,
  useEvent,
  useHealth,
  useIsPro,
  useMe,
  useRetryFailed,
  useWeek,
} from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { recoveryBand } from '@/lib/day';
import { formatDay } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';

import { LoadError } from '../LoadError';

const t = copy.day;
const TILE = 148;

/** "Seu dia": recovery and the next race side by side, then the workout of today. */
export function YourDay() {
  return (
    <View style={styles.grid}>
      <View style={styles.pair}>
        <Recovery />
        <NextRace />
      </View>
      <Device />
      <TodayWorkout />
    </View>
  );
}

// As tall as the cards they stand for, so nothing jumps under the finger when the data arrives.
const Loading = ({ height }: { height: number }) => <Skeleton height={height} round={radius.lg} />;
const HalfLoading = () => (
  <View style={styles.half}>
    <Loading height={TILE} />
  </View>
);

/** The small tiles have no room for the full error. */
function TileError({ title }: { title: string }) {
  const retry = useRetryFailed();
  return (
    <Card style={[styles.half, styles.tile]}>
      <Text variant="label" color="subtle">
        {title}
      </Text>
      <Text variant="headline">{copy.common.errorTitle}</Text>
      <Button
        size="sm"
        variant="secondary"
        label={copy.common.retry}
        onPress={() => void retry()}
      />
    </Card>
  );
}

function Recovery() {
  const router = useAppRouter();
  const health = useHealth(1);
  if (health.isError) return <TileError title={t.recovery} />;
  if (!health.data) return <HalfLoading />;

  const today = health.data.at(-1);
  if (!today) {
    return (
      <Card
        style={[styles.half, styles.tile]}
        testID="day-recovery"
        accessibilityLabel={`${t.noDevice.title} ${t.noDevice.text}`}
        onPress={() => router.push('/devices')}
      >
        <Text variant="label" color="subtle">
          {t.recovery}
        </Text>
        <View testID="day-connect" style={styles.noRace}>
          <Text variant="headline">{t.noDevice.title}</Text>
          <Text variant="callout" color="blueText">
            {t.noDevice.cta}
          </Text>
        </View>
      </Card>
    );
  }
  const open = () =>
    router.push({ pathname: '/plan', params: { view: 'recovery', at: Date.now() } });
  const { recovery } = today;
  if (recovery === undefined) {
    const { unknown } = copy.plan.recovery;
    return (
      <MetricTile
        testID="day-recovery"
        label={t.recovery}
        value="–"
        note={unknown}
        accessibilityLabel={`${t.recovery}: ${unknown}`}
        onPress={open}
      />
    );
  }
  const band = t.bands[recoveryBand(recovery)];
  return (
    <MetricTile
      testID="day-recovery"
      label={t.recovery}
      value={recovery}
      unit="%"
      note={band}
      mark={
        <RingGauge
          bare
          size={28}
          value={recovery}
          accessibilityLabel={`${t.recovery}: ${recovery}%`}
        />
      }
      accessibilityLabel={`${t.recovery}: ${recovery}%. ${band}`}
      onPress={open}
    />
  );
}

/** "Whoop conectado", with the dot that means live. */
function Device() {
  const { colors } = useTheme();
  const device = useDevices().data?.find((one) => one.status === 'connected');
  if (!device) return null;
  return (
    <View accessible style={styles.device} testID="day-device">
      <View style={[styles.dot, { backgroundColor: colors.blue }]} />
      <Text variant="callout" color="muted">
        {t.device(copy.devices.names[device.id])}
      </Text>
    </View>
  );
}

function TodayWorkout() {
  const router = useAppRouter();
  const { colors } = useTheme();
  const isPro = useIsPro();
  const health = useHealth(1).data;
  const retry = useRetryFailed();
  const week = useWeek();
  if (week.isError) {
    return (
      <Card>
        <LoadError onRetry={() => void retry()} />
      </Card>
    );
  }
  if (!week.data) return <Loading height={236} />;

  const now = new Date();
  const day = week.data.find((d) => isSameDay(new Date(d.date), now));
  const workout = day?.workout;
  const isDone = day?.status === 'done';
  const minutes = workout?.blocks.reduce((sum, block) => sum + block.minutes, 0) ?? 0;
  return (
    <Card style={styles.workout} testID="day-workout">
      <Text variant="label" color="subtle">
        {t.today}
      </Text>
      <Text variant="title">{workout?.title ?? t.rest.title}</Text>
      <Text color="muted" style={styles.small}>
        {workout
          ? [sports[workout.sport].name, t.minutes(minutes), t.zone(workout.zone)].join(' · ')
          : t.rest.text}
      </Text>
      {isDone ? (
        <Text variant="headline" color="blueText">
          {t.done}
        </Text>
      ) : null}
      {workout && health?.at(-1)?.recovery !== undefined ? (
        <View style={[styles.why, { borderTopColor: colors.line }]}>
          <ProGate
            isPro={isPro}
            feature="recovery_advice"
            preview={<Text color="muted">{copy.pro.sample}</Text>}
          >
            <Text color="muted" style={styles.small}>
              {workout.why ?? t.rest.text}
            </Text>
          </ProGate>
        </View>
      ) : null}
      <View style={styles.buttons}>
        {workout && !isDone ? (
          <Button
            variant="primary"
            full
            size="lg"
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
          full
          variant="ghost"
          label={t.seePlan}
          testID="day-plan"
          onPress={() => router.navigate('/plan')}
        />
      </View>
    </Card>
  );
}

const Amount = ({ before, value, unit }: { before?: string; value: number; unit: string }) => (
  <View style={styles.amount}>
    {before ? (
      <Text variant="headline" color="muted" style={styles.unit}>
        {before}
      </Text>
    ) : null}
    <Text variant="metric">{formatNumber(value)}</Text>
    <Text variant="headline" color="muted" style={styles.unit}>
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
    return <HalfLoading />;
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
          <Text variant="label" color="subtle">
            {t.nextRace}
          </Text>
          <Flag size={16} color={colors.blueText} strokeWidth={2} />
        </View>
        <View style={styles.noRace}>
          <Text variant="headline">{t.noRace.title}</Text>
          <Text variant="callout" color="muted">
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
      <Text variant="label" color="subtle" numberOfLines={1}>
        {t.nextRace}
      </Text>
      {days === 0 ? (
        <Text variant="headline" accessibilityRole="header">
          {t.raceToday}
        </Text>
      ) : (
        <Amount before={t.missing(days)} value={days} unit={t.days(days)} />
      )}
      <View style={styles.raceName}>
        <Text variant="headline" numberOfLines={1} style={styles.small}>
          {event?.name ?? t.yourRace}
        </Text>
        {going.length > 0 ? (
          <AvatarStack people={going} max={3} />
        ) : (
          <Text variant="callout" color="muted">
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
  tile: { minHeight: TILE, justifyContent: 'space-between' },
  tileHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  small: { fontSize: 14, lineHeight: 20 },
  workout: { gap: space.xs },
  buttons: { gap: space.xs, marginTop: space.lg },
  why: { borderTopWidth: 1, marginTop: space.md, paddingTop: space.md },
  device: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingLeft: space.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  amount: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  unit: { fontSize: 14, lineHeight: 22 },
  noRace: { gap: space.xs },
  raceName: { gap: space.sm },
});
