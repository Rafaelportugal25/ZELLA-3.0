import { Activity, ChartLine, Heart, Moon, Zap, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  LineChart,
  ProgressBar,
  PressableScale,
  RingGauge,
  SegmentedControl,
  Skeleton,
  StatBlock,
  Text,
} from '@/components/ui';
import { useHealth } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { recoveryBand } from '@/lib/day';
import { formatDay } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import type { PlanOverview } from '@/services';
import { radius, space, useTheme } from '@/theme';
import type { HealthDay } from '@/types/models';

import { LoadError } from '../LoadError';
import { AdviceCard } from './AdviceCard';

const t = copy.plan.recovery;

type Metric = keyof typeof t.metrics;
const TILES: { id: Exclude<Metric, 'recovery'>; icon: LucideIcon; lowerIsBetter?: boolean }[] = [
  { id: 'sleepHours', icon: Moon },
  { id: 'hrv', icon: Activity },
  { id: 'restingHr', icon: Heart, lowerIsBetter: true },
  { id: 'strain', icon: Zap },
];
const decimalsOf = (metric: Metric) => (metric === 'sleepHours' || metric === 'strain' ? 1 : 0);
const valuesOf = (days: HealthDay[], metric: Metric) => days.flatMap((day) => day[metric] ?? []);
const averageOf = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length;

/** Today's numbers from the watch, each one with its trend. */
export function RecoveryView({ overview }: { overview: PlanOverview | undefined }) {
  const router = useAppRouter();
  const health = useHealth(90);
  const [metric, setMetric] = useState<Metric>('recovery');
  if (health.isError) {
    return (
      <Card>
        <LoadError onRetry={() => health.refetch()} />
      </Card>
    );
  }
  if (!health.data) {
    return (
      <>
        <Skeleton height={148} round={radius.lg} />
        <Skeleton height={230} round={radius.lg} />
      </>
    );
  }
  const advice = overview ? <AdviceCard advice={overview.advice} /> : null;
  const today = health.data.at(-1);
  if (!today) {
    return (
      <>
        <Card style={styles.connect} testID="plan-connect">
          <Text variant="headline" accessibilityRole="header">
            {t.device.title}
          </Text>
          <Text color="muted">{t.device.text}</Text>
          <Button
            variant="primary"
            size="sm"
            label={t.device.cta}
            testID="plan-connect-device"
            onPress={() => router.push('/devices')}
          />
        </Card>
        {advice}
      </>
    );
  }
  return (
    <>
      <Bento days={health.data} today={today} metric={metric} onMetric={setMetric} />
      <Trend days={health.data} metric={metric} />
      {advice}
    </>
  );
}

interface BentoProps {
  days: HealthDay[];
  today: HealthDay;
  metric: Metric;
  onMetric: (metric: Metric) => void;
}

function Bento({ days, today, metric, onMetric }: BentoProps) {
  const { colors } = useTheme();
  const { recovery } = today;
  const band = recovery === undefined ? t.unknown : copy.day.bands[recoveryBand(recovery)];
  const lastWeek = days.slice(-8, -1);
  const rank = (id: Metric, value: number) => {
    const values = valuesOf(days, id);
    const lowest = Math.min(...values);
    return Math.max(0.06, (value - lowest) / Math.max(1, Math.max(...values) - lowest));
  };
  // No watch measures everything.
  const tiles = TILES.filter(({ id }) => valuesOf(days, id).length > 0);
  const tile = (id: Metric) => ({
    backgroundColor: colors.surface,
    borderColor: metric === id ? colors.blue : 'transparent',
  });
  return (
    <View style={styles.bento}>
      <PressableScale
        onPress={() => onMetric('recovery')}
        accessibilityLabel={`${t.metrics.recovery}: ${recovery === undefined ? '' : `${recovery}%. `}${band}. ${t.open(t.metrics.recovery)}`}
        accessibilityState={{ selected: metric === 'recovery' }}
        aria-pressed={metric === 'recovery'}
        testID="metric-recovery"
        style={[styles.tile, styles.wide, tile('recovery')]}
      >
        <View style={styles.big}>
          <Text variant="label" color="subtle" style={styles.flex}>
            {t.metrics.recovery}
          </Text>
          {recovery === undefined ? null : (
            <RingGauge bare size={44} value={recovery} accessibilityLabel={`${recovery}%`} />
          )}
        </View>
        {recovery === undefined ? null : (
          <Text variant="metricXl" style={styles.giant}>
            {recovery}
            <Text variant="metricXl" color="subtle" style={styles.giant}>
              %
            </Text>
          </Text>
        )}
        <View>
          <Text variant="headline" accessibilityRole="header">
            {band}
          </Text>
          {[
            recovery === undefined ? t.unknownText : null,
            today.isEstimated ? t.estimated : null,
            today.sleepQuality === undefined ? null : t.quality(today.sleepQuality),
          ].map((line) =>
            line === null ? null : (
              <Text key={line} variant="callout" color="muted">
                {line}
              </Text>
            ),
          )}
        </View>
      </PressableScale>
      <View style={styles.grid}>
        {tiles.map(({ id, icon: Icon, lowerIsBetter }) => {
          const decimals = decimalsOf(id);
          const value = today[id];
          const before = valuesOf(lastWeek, id);
          return (
            <PressableScale
              key={id}
              onPress={() => onMetric(id)}
              accessibilityLabel={`${t.metrics[id]}: ${value === undefined ? t.noToday : `${formatNumber(value, decimals)} ${t.units[id]}`}. ${t.open(t.metrics[id])}`}
              accessibilityState={{ selected: metric === id }}
              aria-pressed={metric === id}
              testID={`metric-${id}`}
              style={[styles.tile, styles.half, tile(id)]}
            >
              <View style={styles.icon}>
                <Icon size={16} color={colors.muted} strokeWidth={1.75} />
              </View>
              <StatBlock
                label={t.metrics[id]}
                value={value ?? '–'}
                decimals={decimals}
                unit={value === undefined ? undefined : t.units[id]}
                // The effort of today is still adding up, so it has nothing to compare with.
                delta={
                  id === 'strain' || value === undefined || before.length === 0
                    ? undefined
                    : {
                        value: Number((value - averageOf(before)).toFixed(decimals)),
                        decimals,
                        label: t.versus,
                        lowerIsBetter,
                      }
                }
              />
              {/* Where today is between the lowest and the highest of the period. */}
              <View style={styles.bar}>
                <ProgressBar
                  value={value === undefined ? 0 : rank(id, value)}
                  label={t.metrics[id]}
                />
              </View>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const PERIODS = ['7', '30', '90'] as const;

function Trend({ days, metric }: { days: HealthDay[]; metric: Metric }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<(typeof PERIODS)[number]>('30');
  const shown = days.slice(-Number(period)).filter((day) => day[metric] !== undefined);
  const values = valuesOf(shown, metric);
  const decimals = decimalsOf(metric);
  const format = (value: number) => formatNumber(value, decimals);
  const numbers = [
    [t.average, averageOf(values)],
    [t.lowest, Math.min(...values)],
    [t.highest, Math.max(...values)],
  ] as const;
  const name = t.metrics[metric];
  const hasTrend = values.length > 1;
  const last = shown.at(-1)?.date;
  return (
    <Card style={styles.trend} testID="plan-trend">
      <Text variant="headline" accessibilityRole="header" testID="plan-trend-title">
        {name}
      </Text>
      <SegmentedControl
        options={PERIODS.map((value) => ({ value, label: t.periods[value] }))}
        value={period}
        onChange={setPeriod}
        accessibilityLabel={t.period}
      />
      {hasTrend ? null : <Text color="muted">{t.fewDays}</Text>}
      {hasTrend ? (
        <LineChart
          values={values}
          format={format}
          color={colors.blue}
          lowerIsBetter={metric === 'restingHr'}
          ends={[
            formatDay(shown[0].date),
            last === days.at(-1)?.date ? copy.plan.today : formatDay(last ?? shown[0].date),
          ]}
          accessibilityLabel={`${t.trend(name)}, ${t.periods[period]}. ${numbers
            .map(([label, value]) => `${label}: ${format(value)}`)
            .join(', ')}`}
        />
      ) : null}
      {hasTrend ? (
        <View style={styles.numbers}>
          {numbers.map(([label, value]) => (
            <View key={label} style={styles.flex}>
              <StatBlock
                label={label}
                value={format(value)}
                unit={t.units[metric]}
                size="metricSm"
              />
            </View>
          ))}
        </View>
      ) : null}
      <Button
        size="sm"
        variant="secondary"
        icon={ChartLine}
        label={t.insights}
        testID="plan-insights"
        onPress={() => router.push('/insights')}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  connect: { gap: space.sm },
  bento: { gap: space.md },
  tile: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg },
  wide: { gap: space.sm },
  big: { flexDirection: 'row', alignItems: 'center' },
  giant: { fontSize: 88, lineHeight: 88 },
  bar: { marginTop: space.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  half: { flexBasis: '45%', flexGrow: 1 },
  icon: { position: 'absolute', top: space.lg, right: space.lg },
  trend: { gap: space.lg },
  numbers: { flexDirection: 'row', gap: space.sm },
});
