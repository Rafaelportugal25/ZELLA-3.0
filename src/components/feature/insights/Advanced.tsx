import { StyleSheet, View } from 'react-native';

import { Button, Card, Delta, LineChart, ProGate, Skeleton, Text } from '@/components/ui';
import type { ProFeatureId } from '@/config/pro';
import { sports } from '@/data/sports';
import { useAdvancedInsights } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatDuration, formatNumber } from '@/lib/format';
import type { AdvancedInsights, PeerMetric } from '@/lib/insights';
import { radius, space, useTheme } from '@/theme';

import { LoadError } from '../LoadError';

const t = copy.insights;

/** Shown dimmed behind the lock. Nobody's real numbers. */
const SAMPLE: AdvancedInsights = {
  load: [4, 4.6, 5, 3.8, 5.2, 5.8, 6, 4.4, 5.9, 6.3, 6.6, 6.2],
  hasWatch: true,
  recovery: [62, 66, 61, 70, 68, 72, 71, 75, 73, 78, 76, 80],
  sleep: [6.8, 7, 6.9, 7.1, 7.3, 7.2, 7.4, 7.3, 7.6, 7.4, 7.7, 7.8],
  sports: [
    { sport: 'run', hours: 12, previous: 10 },
    { sport: 'strength', hours: 7, previous: 7.5 },
  ],
  peers: {
    count: 24,
    isLocal: true,
    position: 6,
    rows: [
      { metric: 'workouts', mine: 5, theirs: 4.2 },
      { metric: 'hours', mine: 5.4, theirs: 4.6 },
    ],
  },
};

/** The trends and comparisons of Pro (APP.md, 8.14). */
export function Advanced({ isPro }: { isPro: boolean }) {
  const advanced = useAdvancedInsights(isPro);
  if (isPro && advanced.isError) return <LoadError onRetry={() => advanced.refetch()} />;
  if (isPro && !advanced.data) return <Skeleton height={420} round={radius.lg} />;
  const data = advanced.data ?? SAMPLE;
  return (
    <View style={styles.root} testID="insights-advanced">
      <Text variant="headline" accessibilityRole="header">
        {t.pro}
      </Text>
      <Locked isPro={isPro} feature="advanced_insights" title={t.trends} text={t.trendsText}>
        <Trends data={data} />
      </Locked>
      {isPro && data.sports.length > 0 ? (
        <Card style={styles.card} testID="insight-evolution">
          <Title title={t.evolution} text={t.evolutionText} />
          <Evolution data={data} />
        </Card>
      ) : null}
      {data.peers ? (
        <Locked
          isPro={isPro}
          feature="compare_athletes"
          title={t.peers}
          text={isPro ? t.peersText(data.peers.count, data.peers.isLocal) : undefined}
        >
          <Compared peers={data.peers} />
        </Locked>
      ) : null}
    </View>
  );
}

const Title = ({ title, text }: { title: string; text?: string }) => (
  <View>
    <Text variant="headline">{title}</Text>
    {text ? (
      <Text variant="callout" color="muted">
        {text}
      </Text>
    ) : null}
  </View>
);

interface LockedProps {
  isPro: boolean;
  feature: ProFeatureId;
  title: string;
  text?: string;
  children: React.ReactNode;
}

const Locked = ({ isPro, feature, title, text, children }: LockedProps) => (
  <Card style={styles.card} testID={`insight-${feature}`}>
    <Title title={title} text={text} />
    <ProGate isPro={isPro} feature={feature} preview={children}>
      {children}
    </ProGate>
  </Card>
);

function Trends({ data }: { data: AdvancedInsights }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { load, recovery, sleep } = data;
  const hours = (value: number) => `${formatNumber(value, 1)} h`;
  const lines = [
    { name: t.load, values: load, format: hours, color: colors.blue },
    {
      name: t.recovery,
      values: recovery,
      format: (value: number) => `${formatNumber(value)}%`,
      color: colors.blue,
    },
    { name: t.sleep, values: sleep, format: hours, color: colors.muted },
  ].filter(({ values }) => values.length > 1);
  return (
    <View style={styles.trends}>
      {lines.map(({ name, values, format, color }) => {
        const last = format(values[values.length - 1]);
        return (
          <View key={name} style={styles.trend}>
            <View style={styles.spread}>
              <Text>{name}</Text>
              <Text variant="metricSm">{last}</Text>
            </View>
            <LineChart
              height={72}
              values={values}
              format={format}
              color={color}
              ends={['', '']}
              accessibilityLabel={t.trend(name, format(values[0]), last)}
            />
          </View>
        );
      })}
      {!data.hasWatch ? (
        <View style={styles.trend}>
          <Text color="muted">{t.noDevice}</Text>
          <Button
            size="sm"
            variant="secondary"
            label={copy.plan.recovery.device.cta}
            testID="insights-connect"
            onPress={() => router.push('/devices')}
          />
        </View>
      ) : null}
    </View>
  );
}

function Evolution({ data }: { data: AdvancedInsights }) {
  const { colors } = useTheme();
  return (
    <View style={styles.trend}>
      {data.sports.map(({ sport, hours, previous }) => {
        const { icon: Icon, name } = sports[sport];
        const change = Number((hours - previous).toFixed(1));
        return (
          <View key={sport} style={styles.sport}>
            <Icon size={20} color={colors.ink} strokeWidth={1.75} />
            <Text numberOfLines={1} style={styles.flex}>
              {name}
            </Text>
            <Text variant="metricSm">{formatNumber(hours, 1)} h</Text>
            <View style={styles.change}>
              <Delta
                text={`${formatNumber(Math.abs(change), 1)} h`}
                direction={change === 0 ? undefined : change < 0 ? 'down' : 'up'}
                isGood={change >= 0}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const metricText = (metric: PeerMetric, value: number) =>
  metric === 'tenK' ? formatDuration(Math.round(value)) : formatNumber(value, 1);

function Compared({ peers }: { peers: NonNullable<AdvancedInsights['peers']> }) {
  const { colors } = useTheme();
  return (
    <View style={styles.trend}>
      {peers.position === null ? null : (
        <Text variant="headline" accessibilityRole="header">
          {t.position(peers.position, peers.count + 1)}
        </Text>
      )}
      {peers.rows.map(({ metric, mine, theirs }) => {
        const top = Math.max(mine, theirs, 0.1);
        // The better number has the longer bar, also when it is a time.
        const widthOf = (value: number) =>
          (metric === 'tenK' ? Math.min(mine, theirs) / value : value / top) * 100;
        const bars = [
          { name: t.you, value: mine, color: colors.blue },
          { name: t.average, value: theirs, color: colors.muted },
        ];
        return (
          <View key={metric} style={styles.metric}>
            <Text variant="callout" color="muted">
              {t.metrics[metric]}
            </Text>
            {bars.map(({ name, value, color }) => (
              <View key={name} style={styles.peer}>
                <Text variant="callout" style={styles.who}>
                  {name}
                </Text>
                <View style={styles.flex}>
                  <View
                    style={[styles.bar, { width: `${widthOf(value)}%`, backgroundColor: color }]}
                  />
                </View>
                <Text variant="headline" style={styles.value}>
                  {metricText(metric, value)}
                </Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: space.md },
  card: { gap: space.lg },
  trends: { gap: space.xl },
  trend: { gap: space.md },
  spread: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sport: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  change: { width: 76, alignItems: 'flex-end' },
  metric: { gap: space.xs },
  peer: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  who: { width: 44 },
  bar: { height: 10, borderRadius: radius.pill },
  value: { width: 56, textAlign: 'right' },
});
