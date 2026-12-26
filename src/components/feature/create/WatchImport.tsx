import { ChevronRight, Timer, Watch } from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, Skeleton, Text, useSheet } from '@/components/ui';
import { sports } from '@/data/sports';
import { useWatchWorkouts } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useIsReal } from '@/hooks/use-auth';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { formatDay, formatTime } from '@/lib/dates';
import { activityMetrics } from '@/lib/metrics';
import { radius, space, useTheme } from '@/theme';
import type { Units } from '@/lib/format';
import type { NewActivity } from '@/types/models';

import { LoadError } from '../LoadError';

const t = copy.workoutForm.import;

const whenOf = ({ startedAt }: NewActivity) => `${formatDay(startedAt)}, ${formatTime(startedAt)}`;
const summaryOf = (workout: NewActivity, units: Units) =>
  activityMetrics({ ...workout, id: 'preview', userId: 'me' }, units)
    .slice(0, 3)
    .map(({ id, label, value, unit }) =>
      id === 'time' ? value : `${value} ${unit ?? label.toLowerCase()}`,
    )
    .join(' · ');

interface WatchImportProps {
  /** The recorded workout in the form now. */
  base: NewActivity | null;
  onPick: (workout: NewActivity) => void;
  onClear: () => void;
}

export function WatchImport({ base, onPick, onClear }: WatchImportProps) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { openSheet, closeSheet } = useSheet();
  const isReal = useIsReal();
  const { data: workouts, isError, refetch } = useWatchWorkouts();

  if (base) {
    const Icon = base.source === 'live' ? Timer : Watch;
    return (
      <Card style={styles.row} testID="imported">
        <Icon size={24} color={colors.blueText} strokeWidth={1.75} />
        <View style={styles.text}>
          <Text variant="headline">{base.source === 'live' ? t.filledLive : t.filled}</Text>
          <Text variant="callout" color="muted">
            {whenOf(base)}
          </Text>
        </View>
        <Button size="sm" variant="ghost" label={t.clear} testID="import-clear" onPress={onClear} />
      </Card>
    );
  }
  if (isError) {
    return (
      <Card>
        <LoadError onRetry={() => refetch()} />
      </Card>
    );
  }
  if (workouts === undefined) return <Skeleton height={74} round={radius.lg} />;

  // The browser cannot reach the watch.
  const isAway = isReal && Platform.OS === 'web' && !workouts;
  const text = isAway
    ? t.onlyPhone
    : !workouts
      ? t.noDevice
      : workouts.length > 0
        ? t.ready(workouts.length)
        : t.none;
  const content = (
    <>
      <Watch size={24} color={colors.blueText} strokeWidth={1.75} />
      <View style={styles.text}>
        <Text variant="headline">{t.title}</Text>
        <Text variant="callout" color="muted">
          {text}
        </Text>
      </View>
    </>
  );
  if (isAway || workouts?.length === 0) {
    return (
      <Card style={styles.row} testID="import">
        {content}
      </Card>
    );
  }
  const openList = (items: NewActivity[]) =>
    openSheet(
      <View style={styles.list}>
        <Text color="muted">{t.sheetText}</Text>
        {items.map((workout) => (
          <WorkoutRow
            key={workout.startedAt}
            workout={workout}
            onPress={() => closeSheet(() => onPick(workout))}
          />
        ))}
      </View>,
      { title: t.sheetTitle },
    );
  return (
    <Card
      style={styles.row}
      testID="import"
      accessibilityLabel={`${t.title}. ${text}`}
      onPress={() => (workouts ? openList(workouts) : router.push('/devices'))}
    >
      {content}
      <ChevronRight size={20} color={colors.muted} strokeWidth={1.75} />
    </Card>
  );
}

function WorkoutRow({ workout, onPress }: { workout: NewActivity; onPress: () => void }) {
  const units = useUnits();
  const { colors } = useTheme();
  const { icon: Icon, name } = sports[workout.sport];
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={`${workout.title}. ${name}. ${whenOf(workout)}. ${summaryOf(workout, units)}`}
      testID="watch-workout"
      style={styles.row}
    >
      <Icon size={24} color={colors.ink} strokeWidth={1.75} />
      <View style={styles.text}>
        <Text variant="headline">{workout.title}</Text>
        <Text variant="callout" color="muted">
          {whenOf(workout)}
        </Text>
        <Text variant="callout">{summaryOf(workout, units)}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: 2 },
  list: { gap: space.sm },
});
