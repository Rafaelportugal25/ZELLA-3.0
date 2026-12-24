import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  BarChart,
  Card,
  DayLine,
  Delta,
  Donut,
  HeatMap,
  LineChart,
  StatBlock,
  Text,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { formatDuration, formatNumber, paceIn } from '@/lib/format';
import type { Insights, SportShare } from '@/lib/insights';
import { hoursText } from '@/lib/plan';
import { space, useTheme } from '@/theme';

const t = copy.insights;

/** Hours and kilometers, with the change over the same time before. */
export function Totals({ insights }: { insights: Insights }) {
  const { period, totals, previous } = insights;
  const items = [
    { id: 'hours', label: t.hours, unit: 'h', decimals: period === 'year' ? 0 : 1 },
    { id: 'km', label: t.km, unit: 'km', decimals: 0 },
  ] as const;
  return (
    <View style={styles.row}>
      {items.map(({ id, label, unit, decimals }) => {
        // Rounded before subtracting, so the change matches the numbers people see.
        const round = (value: number) => Number(value.toFixed(decimals));
        const value = round(totals[id]);
        return (
          <Card key={id} style={styles.tile} testID={`insight-${id}`}>
            <StatBlock
              label={label}
              value={value}
              unit={unit}
              decimals={decimals}
              delta={previous ? { value: round(value - round(previous[id])), decimals } : undefined}
            />
            {previous ? (
              <Text variant="caption" color="muted">
                {t.versus[period]}
              </Text>
            ) : null}
          </Card>
        );
      })}
    </View>
  );
}

export function HoursChart({ insights }: { insights: Insights }) {
  const { bars } = insights;
  // Early in the day there is nothing to show yet, so the last training day opens.
  const [selected, setSelected] = useState(() => {
    const last = bars.findLastIndex(({ value }) => value > 0);
    return last < 0 ? bars.length - 1 : last;
  });
  return (
    <Card style={styles.card} testID="insight-chart">
      <View style={styles.spread}>
        <Text variant="overline" color="muted">
          {t.chart}
        </Text>
        <Text variant="caption" color="muted" testID="insight-bar">
          {bars[selected].description}
        </Text>
      </View>
      <BarChart
        bars={bars.map(({ label, description, value }) => ({
          label,
          value,
          description: `${description}: ${hoursText(value * 60)}`,
        }))}
        selected={selected}
        onSelect={setSelected}
        format={(hours) => (hours < 10 ? hoursText(hours * 60) : `${formatNumber(hours)} h`)}
        accessibilityLabel={t.chart}
      />
      <Text variant="caption" color="muted">
        {t.hint}
      </Text>
    </Card>
  );
}

export function Sports({ parts, note }: { parts: SportShare[]; note?: string }) {
  const total = parts.reduce((sum, { hours }) => sum + hours, 0);
  const percent = (hours: number) => `${formatNumber((hours / total) * 100)}%`;
  if (total === 0) return null;
  return (
    <Card style={styles.card} testID="insight-sports">
      <View style={styles.spread}>
        <Text variant="overline" color="muted">
          {t.sports}
        </Text>
        {note ? (
          <Text variant="caption" color="muted">
            {note}
          </Text>
        ) : null}
      </View>
      <View style={styles.donut}>
        <Donut
          parts={parts.map(({ sport, hours }) => ({ value: hours, color: sports[sport].color }))}
          accessibilityLabel={`${t.sports}: ${parts
            .map(({ sport, hours }) => `${sports[sport].name} ${percent(hours)}`)
            .join(', ')}`}
        >
          <Text variant="stat">{formatNumber(total, total < 10 ? 1 : 0)}</Text>
          <Text variant="caption" color="muted">
            {t.hours.toLowerCase()}
          </Text>
        </Donut>
        <View style={styles.legend}>
          {parts.map(({ sport, hours }) => (
            <View key={sport} style={styles.sport}>
              <View style={[styles.swatch, { backgroundColor: sports[sport].color }]} />
              <Text numberOfLines={1} style={styles.flex}>
                {sports[sport].name}
              </Text>
              <Text variant="statSm">{percent(hours)}</Text>
            </View>
          ))}
        </View>
      </View>
    </Card>
  );
}

export function BestHour({ best }: { best: NonNullable<Insights['best']> }) {
  return (
    <Card style={styles.card} testID="insight-best">
      <Text variant="overline" color="muted">
        {t.best}
      </Text>
      <View accessible accessibilityLabel={t.bestLabel(best.hour)}>
        <Text variant="stat">{best.hour}h</Text>
      </View>
      <DayLine hour={best.hour} />
      <Text variant="caption" color="muted">
        {t.bestText(formatNumber(best.share * 100))}
      </Text>
    </Card>
  );
}

export function Consistency({ heat }: { heat: Insights['heat'] }) {
  const trained = heat.filter(({ minutes }) => minutes > 0).length;
  const text = t.streakText(trained, heat.length);
  return (
    <Card style={styles.card} testID="insight-heat">
      <View style={styles.spread}>
        <Text variant="overline" color="muted">
          {t.streak}
        </Text>
        <Text variant="caption" color="muted">
          {text}
        </Text>
      </View>
      <HeatMap
        values={heat.map(({ minutes }) => minutes)}
        accessibilityLabel={`${t.heat}: ${text}`}
      />
      <Text variant="caption" color="muted">
        {t.heat}
      </Text>
    </Card>
  );
}

export function Pace({ insights }: { insights: Insights }) {
  const { colors } = useTheme();
  const units = useUnits();
  const { period } = insights;
  const pace = insights.pace.map(({ date, secPerKm }) => ({
    date,
    seconds: Math.round(paceIn(secPerKm, units)),
  }));
  const paceText = (seconds: number) => `${formatDuration(seconds)} /${units}`;
  if (pace.length < 2) return null;
  const [first, last] = [pace[0], pace[pace.length - 1]];
  // The change is between the averages of the two halves: single runs vary too much.
  const half = Math.floor(pace.length / 2);
  const average = (runs: typeof pace) =>
    runs.reduce((sum, { seconds }) => sum + seconds, 0) / runs.length;
  const change = Math.round(average(pace.slice(-half)) - average(pace.slice(0, half)));
  return (
    <Card style={styles.card} testID="insight-pace">
      <View style={styles.spread}>
        <Text variant="overline" color="muted">
          {t.pace}
        </Text>
        <Text variant="caption" color="muted">
          {t.paceRanges[period]}
        </Text>
      </View>
      <View style={styles.spread}>
        <Text variant="stat">{paceText(last.seconds)}</Text>
        <Delta
          text={`${formatDuration(Math.abs(change))} ${t.paceDelta}`}
          direction={change === 0 ? undefined : change < 0 ? 'down' : 'up'}
          isGood={change <= 0}
        />
      </View>
      <LineChart
        values={pace.map(({ seconds }) => seconds)}
        format={formatDuration}
        color={colors.brand}
        ends={[formatDay(first.date), formatDay(last.date)]}
        lowerIsBetter
        accessibilityLabel={t.paceLabel(paceText(first.seconds), paceText(last.seconds))}
      />
    </Card>
  );
}

const ENGAGEMENT = ['kudos', 'comments', 'followers'] as const;

export function Engagement({ engagement }: { engagement: Insights['engagement'] }) {
  return (
    <Card style={styles.card} testID="insight-posts">
      <Text variant="overline" color="muted">
        {t.engagement}
      </Text>
      <View style={styles.row}>
        {ENGAGEMENT.map((id) => (
          <View key={id} style={styles.flex}>
            <Text variant="stat">{formatNumber(engagement[id])}</Text>
            <Text variant="caption" color="muted">
              {t[id]}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: space.md },
  tile: { flex: 1, gap: space.xs },
  card: { gap: space.md },
  spread: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.sm,
  },
  donut: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  legend: { flex: 1, gap: space.sm },
  sport: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  swatch: { width: 10, height: 10, borderRadius: 3 },
});
