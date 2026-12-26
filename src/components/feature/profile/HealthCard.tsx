import { Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, StatBlock, Text } from '@/components/ui';
import { useHealth } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { visibilityOf } from '@/lib/profile';
import type { UserView } from '@/services';
import { space, useTheme } from '@/theme';

import { LoadError } from '../LoadError';

const t = copy.profile.health;
const METRICS = ['recovery', 'sleepHours', 'hrv'] as const;

/** Today's numbers from the watch, on my own profile. The padlock says nobody else sees them. */
export function HealthCard({ user }: { user: UserView }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const health = useHealth(1);
  const today = health.data?.at(-1);
  if (health.isError) return <LoadError onRetry={() => health.refetch()} />;
  // Only what the watch told.
  const shown = METRICS.filter((id) => today?.[id] !== undefined);
  if (!today || shown.length === 0) return null;
  const isPrivate = visibilityOf(user, 'health') === 'private';
  const { metrics, units } = copy.plan.recovery;
  return (
    <Card
      onPress={() => router.push('/insights')}
      accessibilityLabel={`${t.title}. ${shown.map((id) => `${metrics[id]}: ${today[id]} ${units[id]}`).join('. ')}. ${isPrivate ? copy.profile.onlyYou : ''} ${t.open}`}
      testID="profile-health"
      style={styles.card}
    >
      <View style={styles.title}>
        <Text variant="headline" style={styles.flex}>
          {t.title}
        </Text>
        {isPrivate ? <Lock size={16} color={colors.muted} strokeWidth={2} /> : null}
      </View>
      <View style={styles.row}>
        {shown.map((id) => (
          <View key={id} style={styles.flex}>
            <StatBlock
              size="metricSm"
              label={metrics[id]}
              value={today[id] ?? '–'}
              decimals={id === 'sleepHours' ? 1 : 0}
              unit={units[id]}
            />
          </View>
        ))}
      </View>
      {isPrivate ? (
        <Text variant="callout" color="muted">
          {t.note}
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: space.md },
  title: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', gap: space.sm },
});
