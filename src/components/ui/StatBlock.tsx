import { StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import { space } from '@/theme';

import { CountUp } from './CountUp';
import { Delta } from './Delta';
import { Text } from './Text';

export interface StatDelta {
  value: number;
  unit?: string;
  decimals?: number;
  /** Extra context, e.g. "vs semana passada". */
  label?: string;
  /** For metrics where lower is better, such as pace. */
  lowerIsBetter?: boolean;
}

export interface StatBlockProps {
  label: string;
  /** Numbers count up; strings such as "5:12" are shown as they are. */
  value: number | string;
  unit?: string;
  decimals?: number;
  delta?: StatDelta;
  size?: 'metricXl' | 'metric' | 'metricSm';
}

export function StatBlock({
  label,
  value,
  unit,
  decimals = 0,
  delta,
  size = 'metric',
}: StatBlockProps) {
  return (
    <View accessible accessibilityLabel={describe({ label, value, unit, decimals, delta })}>
      <Text variant="label" color="subtle" numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.valueRow}>
        {typeof value === 'number' ? (
          <CountUp value={value} decimals={decimals} variant={size} />
        ) : (
          <Text variant={size}>{value}</Text>
        )}
        {unit ? (
          <Text
            variant="callout"
            color="muted"
            style={size === 'metricXl' ? styles.unitLg : styles.unit}
          >
            {unit}
          </Text>
        ) : null}
      </View>
      {delta ? <Change {...delta} /> : null}
    </View>
  );
}

function Change({ value, unit, decimals = 0, label, lowerIsBetter = false }: StatDelta) {
  const up = value > 0;
  const amount = formatNumber(Math.abs(value), decimals);
  return (
    <View style={styles.delta}>
      <Delta
        text={unit === '%' ? `${amount}%` : unit ? `${amount} ${unit}` : amount}
        direction={value === 0 ? undefined : up ? 'up' : 'down'}
        isGood={up !== lowerIsBetter}
      />
      {label ? (
        <Text variant="callout" color="muted" numberOfLines={1} style={styles.deltaLabel}>
          {label}
        </Text>
      ) : null}
    </View>
  );
}

function describe({ label, value, unit, decimals, delta }: StatBlockProps): string {
  const main = typeof value === 'number' ? formatNumber(value, decimals) : value;
  const parts = [`${label}: ${main}${unit ? ` ${unit}` : ''}`];
  if (delta && delta.value !== 0) {
    const verb = delta.value > 0 ? copy.common.increase : copy.common.decrease;
    const amount = formatNumber(Math.abs(delta.value), delta.decimals);
    parts.push([verb, amount, delta.unit, delta.label].filter(Boolean).join(' '));
  }
  return parts.join(', ');
}

const styles = StyleSheet.create({
  valueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, marginTop: space.xs },
  unit: { fontSize: 14, lineHeight: 20, marginBottom: 2 },
  unitLg: { fontSize: 18, lineHeight: 24, marginBottom: 5 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: space.xs, marginTop: space.xs },
  deltaLabel: { flexShrink: 1 },
});
