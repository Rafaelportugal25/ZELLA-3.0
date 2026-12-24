import { StyleSheet, View } from 'react-native';

import { space } from '@/theme';

import { Text } from './Text';

export interface Stat {
  label: string;
  value: string;
  unit?: string;
}

interface StatRowProps {
  stats: Stat[];
  align?: 'left' | 'center';
  size?: 'metric' | 'metricSm';
  testID?: string;
}

/** Numbers side by side, each with its name below. No box: space does the work. */
export function StatRow({ stats, align = 'left', size = 'metricSm', testID }: StatRowProps) {
  return (
    <View testID={testID} style={styles.row}>
      {stats.map(({ label, value, unit }) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}${unit ? ` ${unit}` : ''}`}
          style={styles.stat}
        >
          <Text variant={size} align={align} numberOfLines={1}>
            {value}
            {unit ? (
              <Text variant="callout" color="muted">
                {` ${unit}`}
              </Text>
            ) : null}
          </Text>
          <Text variant="label" color="subtle" align={align} numberOfLines={1}>
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  stat: { flex: 1, gap: space.xs },
});
