import { BadgeCheck } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { EmptyState, ListGroup, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { copy } from '@/lib/copy';
import { formatMonthDay } from '@/lib/dates';
import { recordValue } from '@/lib/profile';
import { space, useTheme } from '@/theme';
import type { PersonalRecord, User } from '@/types/models';

const t = copy.profile;

/** Personal records, sport by sport. */
export function Records({ records }: { records: User['records'] }) {
  const { colors } = useTheme();
  if (records.length === 0) return <EmptyState {...t.noRecords} />;
  const ids = [...new Set(records.map(({ sport }) => sport))];
  return (
    <View style={styles.root} testID="profile-records">
      {ids.map((id) => {
        const { icon: Icon, name } = sports[id];
        return (
          <View key={id} style={styles.group}>
            <View style={styles.title}>
              <Icon size={20} color={colors.ink} strokeWidth={2} />
              <Text variant="headline" accessibilityRole="header">
                {name}
              </Text>
            </View>
            <ListGroup>
              {records
                .filter(({ sport }) => sport === id)
                .map((record) => (
                  <Record key={record.id} record={record} />
                ))}
            </ListGroup>
          </View>
        );
      })}
    </View>
  );
}

function Record({ record }: { record: PersonalRecord }) {
  const { colors } = useTheme();
  const { label, date, verified } = record;
  const source = verified ? t.verified : t.declared;
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${recordValue(record)}. ${formatMonthDay(date)}. ${source}`}
      style={styles.record}
    >
      <View style={styles.flex}>
        <Text style={styles.label}>{label}</Text>
        <View style={styles.source}>
          {verified ? <BadgeCheck size={14} color={colors.blueText} strokeWidth={2} /> : null}
          <Text variant="callout" color="muted" style={styles.flex}>
            {formatMonthDay(date)} · {source}
          </Text>
        </View>
      </View>
      <Text variant="mono" style={styles.value}>
        {recordValue(record)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { gap: space.xxl },
  group: { gap: space.md },
  title: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  record: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  label: { fontSize: 16 },
  value: { fontSize: 18, lineHeight: 24 },
  source: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
