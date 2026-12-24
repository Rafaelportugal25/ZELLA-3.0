import { ChevronRight } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Skeleton, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useActivities } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { formatDuration } from '@/lib/format';
import { distanceText } from '@/lib/metrics';
import { radius, space, useTheme } from '@/theme';

import { LoadError } from '../LoadError';

const t = copy.profile;
const STEP = 5;

/** The latest workouts of the person, a few at a time. */
export function LastWorkouts({ userId }: { userId: string }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const [count, setCount] = useState(STEP);
  const units = useUnits();
  const activities = useActivities(userId);
  if (activities.isError) return <LoadError onRetry={() => activities.refetch()} />;
  if (!activities.data) return <Skeleton height={200} round={radius.lg} />;
  if (activities.data.length === 0) return null;
  const left = activities.data.length - count;
  return (
    <View style={styles.list} testID="last-workouts">
      <Text variant="headline" accessibilityRole="header">
        {t.workouts}
      </Text>
      {activities.data.slice(0, count).map((activity) => {
        const { id, sport, title, startedAt, durationSec } = activity;
        const { icon: Icon, color } = sports[sport];
        const details = [
          formatDay(startedAt),
          distanceText(activity, units),
          formatDuration(durationSec),
        ].filter(Boolean);
        return (
          <Card
            key={id}
            style={styles.row}
            accessibilityLabel={`${title}. ${details.join(', ')}`}
            onPress={() => router.push(`/activity/${id}`)}
          >
            <Icon size={24} color={color} strokeWidth={1.75} />
            <View style={styles.text}>
              <Text variant="headline" numberOfLines={1}>
                {title}
              </Text>
              <Text variant="callout" color="muted">
                {details.join(' · ')}
              </Text>
            </View>
            <ChevronRight size={20} color={colors.muted} strokeWidth={1.75} />
          </Card>
        );
      })}
      {left > 0 ? (
        <Button
          size="sm"
          variant="secondary"
          label={t.allWorkouts(Math.min(STEP * 2, left))}
          testID="workouts-more"
          onPress={() => setCount(count + STEP * 2)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: 2 },
});
