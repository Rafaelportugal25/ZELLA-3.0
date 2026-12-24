import { ChevronRight, Flag } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { PressableScale, Text } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import type { PlanOverview } from '@/services';
import { layout, space, useTheme } from '@/theme';

const t = copy.plan;

/** The race the plan leads to, with the countdown. Without one, an invitation to choose it. */
export function GoalLine({ race }: { race: PlanOverview['race'] }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const title = race
    ? `${race.name ?? copy.day.yourRace} · ${formatDay(race.date)}`
    : t.noRace.title;
  const line = race ? t.countdown(race.daysLeft) : t.noRace.text;
  return (
    <PressableScale
      onPress={() =>
        race?.eventId ? router.push(`/event/${race.eventId}`) : router.navigate('/events')
      }
      accessibilityLabel={`${title}. ${line}`}
      testID="plan-goal"
      style={styles.root}
    >
      <Flag size={18} color={colors.blueText} strokeWidth={2} />
      <View style={styles.text}>
        <Text variant="headline" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text variant="callout" color="muted">
          {line}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.muted} strokeWidth={2} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch,
  },
  text: { flex: 1 },
  title: { fontSize: 14, lineHeight: 20 },
});
