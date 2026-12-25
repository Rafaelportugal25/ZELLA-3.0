import { StyleSheet, View } from 'react-native';

import {
  Avatar,
  AvatarStack,
  Card,
  Delta,
  Grow,
  LineChart,
  PressableScale,
  StatBlock,
  Text,
  useSheet,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { useIsReal } from '@/hooks/use-auth';
import {
  buildHeartRate,
  buildSplits,
  heartRateZones,
  measuredSplits,
  type Split,
} from '@/lib/activity';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { formatDuration, formatNumber } from '@/lib/format';
import { activityMetrics } from '@/lib/metrics';
import type { ActivityView } from '@/services';
import { blueAt, fonts, layout, radius, space, useTheme } from '@/theme';
import type { Activity, User } from '@/types/models';

const t = copy.activity;

export function Metrics({ activity }: { activity: Activity }) {
  const units = useUnits();
  const items = activityMetrics(activity, units).map(({ id, label, value, unit }) => ({
    id: id as string,
    label,
    value,
    unit,
  }));
  if (activity.maxHr) {
    items.push({
      id: 'maxHr',
      label: copy.metrics.maxHr,
      value: formatNumber(activity.maxHr),
      unit: 'bpm',
    });
  }
  if (activity.calories) {
    items.push({
      id: 'calories',
      label: copy.metrics.calories,
      value: formatNumber(activity.calories),
      unit: 'kcal',
    });
  }
  // Long numbers, such as "10.900 kg", need two columns.
  const isLong = items.slice(1).some(({ value, unit = '' }) => value.length + unit.length > 7);
  return (
    <Card style={styles.metrics} testID="activity-metrics">
      {items.map(({ id, ...stat }, i) => (
        // The main number gets a row of its own.
        <View
          key={id}
          style={i === 0 ? styles.mainMetric : isLong ? styles.wideMetric : styles.metric}
        >
          <StatBlock {...stat} size={i === 0 ? 'metricXl' : 'metric'} />
        </View>
      ))}
    </Card>
  );
}

/** Splits only make sense where the pace per kilometre does. */
export function Pace({ activity }: { activity: ActivityView }) {
  const units = useUnits();
  const isReal = useIsReal();
  if (!sports[activity.sport].metrics.includes('pace')) return null;
  // A real workout only has the splits that were measured.
  const splits = isReal
    ? measuredSplits(activity, activity.route ?? [], units)
    : buildSplits(activity, units);
  if (splits.length < 2) return null;
  // The last stretch may be too short to compare on the chart.
  const paces = splits.filter((s) => s.length >= 0.5).map((s) => s.durationSec / s.length);
  const [fast, slow] = [Math.min(...paces), Math.max(...paces)].map(formatDuration);
  return (
    <>
      <Card style={styles.block}>
        <Text variant="headline" accessibilityRole="header">
          {t.paceChart[units]}
        </Text>
        <LineChart
          lowerIsBetter
          values={paces}
          format={formatDuration}
          ends={[`${units} 1`, `${units} ${paces.length}`]}
          accessibilityLabel={`${t.paceChart[units]}. ${t.chartSummary(fast, slow)}`}
        />
      </Card>
      <Splits splits={splits} />
    </>
  );
}

function Splits({ splits }: { splits: Split[] }) {
  const { colors } = useTheme();
  const paces = splits.map((s) => s.durationSec / s.length);
  const slowest = Math.max(...paces);
  const range = slowest - Math.min(...paces) || 1;
  const best = paces.indexOf(Math.min(...paces.filter((_, i) => splits[i].length === 1)));
  return (
    <Card style={styles.block} testID="splits">
      <Text variant="headline" accessibilityRole="header">
        {t.splits}
      </Text>
      <View style={styles.rows}>
        {splits.map(({ number, length }, i) => (
          <View key={number} accessible style={styles.split}>
            <Text variant="mono" color="muted" style={styles.km}>
              {length === 1 ? number : formatNumber(length, 1)}
            </Text>
            <View style={styles.flex}>
              <Grow
                // The fastest fills the row and the slowest, half of it.
                widthPercent={50 + ((slowest - paces[i]) / range) * 50}
                style={[
                  styles.splitBar,
                  { backgroundColor: i === best ? colors.blue : colors.muted },
                ]}
              />
            </View>
            <Text variant="mono" style={styles.splitPace} align="right">
              {formatDuration(paces[i])}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function HeartRate({ activity }: { activity: ActivityView }) {
  const { colors } = useTheme();
  // The curve is of the demo: the server only knows the average and the peak.
  const isReal = useIsReal();
  const series = isReal ? [] : buildHeartRate(activity);
  if (series.length === 0) return null;
  const zones = heartRateZones(series, activity.durationSec, activity.author.age ?? 30);
  const longest = Math.max(...zones);
  const [low, high] = [Math.min(...series), Math.max(...series)].map((v) => formatNumber(v));
  return (
    <>
      <Card style={styles.block}>
        <Text variant="headline" accessibilityRole="header">
          {t.hrChart}
        </Text>
        <LineChart
          values={series}
          format={(value) => formatNumber(value)}
          color={colors.blue}
          ends={['0:00', formatDuration(activity.durationSec)]}
          accessibilityLabel={`${t.hrChart}. ${t.chartSummary(low, high)} bpm`}
        />
      </Card>
      <Card style={styles.block} testID="zones">
        <Text variant="headline" accessibilityRole="header">
          {t.zones}
        </Text>
        <View style={styles.rows}>
          {zones.map((seconds, i) => (
            <View key={i} accessible style={styles.zone}>
              <View style={styles.zoneName}>
                <Text variant="headline" style={styles.small}>
                  {t.zone(i + 1)}
                </Text>
                <Text variant="callout" color="muted" numberOfLines={1}>
                  {t.zoneNames[i]}
                </Text>
              </View>
              <View style={[styles.zoneTrack, { backgroundColor: colors.track }]}>
                <Grow
                  widthPercent={(seconds / longest) * 100}
                  style={[styles.zoneBar, { backgroundColor: blueAt(i) }]}
                />
              </View>
              <Text variant="metricSm" align="right" style={styles.zoneTime}>
                {formatDuration(seconds)}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </>
  );
}

/** This workout against my last similar one. */
export function Comparison({ activity }: { activity: ActivityView }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const units = useUnits();
  const { previous } = activity;
  if (!previous) return null;
  const before = activityMetrics(previous, units);
  const rows = activityMetrics(activity, units).flatMap((metric) => {
    const old = before.find((m) => m.id === metric.id);
    return old ? [{ metric, old, change: metric.raw - old.raw }] : [];
  });
  // More is not always better (an easy run is not worse than a long one): only speed gets a verdict.
  const judged = ['pace', 'pace100', 'speed'];
  return (
    <Card style={styles.block} testID="comparison">
      <View style={styles.compareHeader}>
        <Text variant="headline" accessibilityRole="header">
          {t.compare}
        </Text>
        <PressableScale
          accessibilityRole="link"
          onPress={() => router.push(`/activity/${previous.id}`)}
          style={styles.compareLink}
        >
          <Text variant="callout" color="blueText">
            {t.compareText(previous.title, timeAgo(previous.startedAt))}
          </Text>
        </PressableScale>
      </View>
      <View>
        <View style={styles.compareRow}>
          <View style={styles.compareLabel} />
          <Text variant="callout" color="muted" align="right" style={styles.flex}>
            {activity.isMine ? t.before : t.you}
          </Text>
          <Text variant="callout" color="muted" align="right" style={styles.flex}>
            {activity.isMine ? t.thisOne : activity.author.name.split(' ')[0]}
          </Text>
          <View style={styles.compareChange} />
        </View>
        {rows.map(({ metric, old, change }) => (
          <View
            key={metric.id}
            accessible
            style={[styles.compareRow, { borderTopWidth: 1, borderTopColor: colors.line }]}
          >
            <Text color="muted" style={[styles.compareLabel, styles.small]} numberOfLines={1}>
              {metric.label}
            </Text>
            <Text variant="metricSm" color="muted" align="right" style={styles.flex}>
              {old.value}
            </Text>
            <Text variant="metricSm" align="right" style={styles.flex}>
              {metric.value}
            </Text>
            <View style={styles.compareChange}>
              {old.value === metric.value ? null : !judged.includes(metric.id) ? (
                <Text variant="callout" color="muted">
                  {change > 0 ? '+' : '−'}
                  {difference(metric.id, change)}
                </Text>
              ) : (
                <Delta
                  text={difference(metric.id, change)}
                  direction={change > 0 ? 'up' : 'down'}
                  isGood={change > 0 !== Boolean(metric.lowerIsBetter)}
                />
              )}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

function difference(id: string, change: number): string {
  const size = Math.abs(change);
  if (id === 'time' || id.startsWith('pace')) return formatDuration(size);
  return formatNumber(size, id === 'speed' || (id === 'distance' && size < 100) ? 1 : 0);
}

export function KudosFrom({ people, total }: { people: User[]; total: number }) {
  const { openSheet } = useSheet();
  const label = t.kudos(formatNumber(total));
  if (total === 0) return <Text color="muted">{t.kudosEmpty}</Text>;
  return (
    <PressableScale
      onPress={() => openSheet(<KudosList people={people} total={total} />, { title: label })}
      accessibilityLabel={label}
      testID="kudos-from"
      style={styles.kudos}
    >
      <AvatarStack people={people.slice(0, 5)} max={5} on="bg" />
      <Text variant="headline">
        {t.kudosFrom(
          people[0]?.name.split(' ')[0] ?? label,
          total > 1 ? formatNumber(total - 1) : null,
        )}
      </Text>
    </PressableScale>
  );
}

function KudosList({ people, total }: { people: User[]; total: number }) {
  const router = useAppRouter();
  const { closeSheet } = useSheet();
  const others = total - people.length;
  return (
    <View style={styles.rows}>
      {people.map((user) => (
        <PressableScale
          key={user.id}
          onPress={() => closeSheet(() => router.push(`/profile/${user.id}`))}
          accessibilityLabel={user.name}
          style={styles.person}
        >
          <Avatar id={user.id} name={user.name} />
          <View style={styles.flex}>
            <Text variant="headline">{user.name}</Text>
            <Text variant="callout" color="muted" numberOfLines={1}>
              {user.headline}
            </Text>
          </View>
        </PressableScale>
      ))}
      {others > 0 ? (
        <Text color="muted" align="center" style={styles.others}>
          {t.kudosOthers(formatNumber(others))}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  small: { fontSize: 14, lineHeight: 18 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xl },
  mainMetric: { width: '100%' },
  wideMetric: { width: '50%', paddingRight: space.sm },
  metric: { width: '33.33%', paddingRight: space.sm },
  block: { gap: space.lg },
  rows: { gap: space.md },
  split: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  km: { width: 28 },
  splitBar: { height: 6, borderRadius: radius.pill },
  splitPace: { width: 48 },
  zone: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  zoneName: { width: 78 },
  zoneTrack: { flex: 1, height: 12, borderRadius: radius.pill, overflow: 'hidden' },
  zoneBar: { height: '100%', borderRadius: radius.pill },
  zoneTime: { width: 60 },
  compareHeader: { gap: 2 },
  compareLink: { minHeight: layout.minTouch, justifyContent: 'center' },
  compareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 40,
  },
  compareLabel: { width: 82 },
  compareChange: { width: 62, alignItems: 'flex-end' },
  kudos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch,
    alignSelf: 'flex-start',
  },
  person: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch,
  },
  others: { fontFamily: fonts.medium },
});
