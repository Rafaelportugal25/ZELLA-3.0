import { BadgeCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { copy } from '@/lib/copy';
import { formatMonthDay } from '@/lib/dates';
import { recordValue } from '@/lib/profile';
import { space, useTheme } from '@/theme';
import type { PersonalRecord, User } from '@/types/models';

const t = copy.profile;

/** Personal records, sport by sport. */
export function Records({ records }: { records: User['records'] }) {
  if (records.length === 0) return <EmptyState {...t.noRecords} />;
  const ids = [...new Set(records.map(({ sport }) => sport))];
  return (
    <View style={styles.root} testID="profile-records">
      {ids.map((id) => {
        const { icon: Icon, name, color } = sports[id];
        return (
          <View key={id} style={styles.group}>
            <View style={styles.title}>
              <Icon size={20} color={color} strokeWidth={2} />
              <Text variant="headline" accessibilityRole="header">
                {name}
              </Text>
            </View>
            <View style={styles.grid}>
              {records
                .filter(({ sport }) => sport === id)
                .map((record) => (
                  <Record key={record.id} record={record} />
                ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Record({ record }: { record: PersonalRecord }) {
  const { colors } = useTheme();
  const { label, date, verified } = record;
  return (
    <Card style={styles.record}>
      <Text variant="label" color="subtle" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="metric">{recordValue(record)}</Text>
      <Text variant="callout" color="muted">
        {formatMonthDay(date)}
      </Text>
      <View style={styles.source}>
        {verified ? <BadgeCheck size={14} color={colors.blueText} strokeWidth={2} /> : null}
        <Text variant="callout" color={verified ? 'blueText' : 'muted'} style={styles.flex}>
          {verified ? t.verified : t.declared}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: space.xxl },
  group: { gap: space.md },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  record: { flexBasis: '45%', flexGrow: 1, gap: 2 },
  source: { flexDirection: 'row', gap: space.xs, marginTop: space.sm },
});
