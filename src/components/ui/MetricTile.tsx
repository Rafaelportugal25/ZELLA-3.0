import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { space, useTheme } from '@/theme';

import { Card } from './Card';
import { CountUp } from './CountUp';
import { Text } from './Text';

interface MetricTileProps {
  label: string;
  /** Numbers count up; strings are shown as they are. */
  value: number | string;
  unit?: string;
  decimals?: number;
  icon?: LucideIcon;
  /** Blue dot: live, or in order. */
  isLive?: boolean;
  /** In place of the dot, e.g. a small ring. */
  mark?: ReactNode;
  /** One line below the number. */
  note?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/** One number in a tile. Side by side, tiles share the width. */
export function MetricTile({
  label,
  value,
  unit,
  decimals = 0,
  icon: Icon,
  isLive = false,
  mark,
  note,
  onPress,
  accessibilityLabel,
  testID,
}: MetricTileProps) {
  const { colors } = useTheme();
  return (
    <Card
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={styles.tile}
    >
      <View style={styles.head}>
        {Icon ? <Icon size={16} color={colors.blueText} strokeWidth={2} /> : null}
        <Text variant="label" color="subtle" numberOfLines={1} style={styles.label}>
          {label}
        </Text>
        {mark ?? (isLive ? <View style={[styles.dot, { backgroundColor: colors.blue }]} /> : null)}
      </View>
      <View>
        <View style={styles.value}>
          {typeof value === 'number' ? (
            <CountUp value={value} decimals={decimals} />
          ) : (
            <Text variant="metric">{value}</Text>
          )}
          {unit ? (
            <Text variant="callout" color="muted" style={styles.unit}>
              {unit}
            </Text>
          ) : null}
        </View>
        {note ? (
          <Text variant="callout" color="muted" numberOfLines={2}>
            {note}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, minHeight: 128, justifyContent: 'space-between', gap: space.lg },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 28 },
  label: { flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  value: { flexDirection: 'row', alignItems: 'flex-end', gap: space.xs },
  unit: { marginBottom: 4 },
});
