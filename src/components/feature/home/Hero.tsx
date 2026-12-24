import { isSameDay } from 'date-fns';
import { Flame } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { PhotoHero, ProBadge, StatRow, Text } from '@/components/ui';
import { photoSeed } from '@/data/photos';
import { useActivities, useMe, useStreak } from '@/hooks/queries';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { greetingFor } from '@/lib/day';
import { formatDuration, formatNumber, toUnits } from '@/lib/format';
import { radius, space, useTheme } from '@/theme';
import type { SportId } from '@/types/models';

const t = copy.day;

/** The picture of the main sport of the person. The heroes come first; the rest follow the sport. */
const HEROES: Partial<Record<SportId, string>> = {
  run: 'hero-running',
  cycling: 'hero-cycling',
  triathlon: 'hero-cycling',
  hyrox: 'sled',
  crossfit: 'ropes-02',
  strength: 'gym-03',
  swim: 'swim-02',
};

export function HomeHero() {
  const me = useMe().data;
  const sport = me?.sports[0];
  const slot = sport && HEROES[sport];
  return (
    <PhotoHero
      bleed
      tone
      height={400}
      seed={slot ? photoSeed(slot) : 'hero'}
      sport={sport}
      testID="home-hero"
    >
      <View style={styles.text}>
        <Greeting />
        <Today />
      </View>
    </PhotoHero>
  );
}

function Greeting() {
  const me = useMe().data;
  return (
    <View accessible accessibilityRole="header" testID="greeting">
      <Text variant="callout">{copy.home.greeting[greetingFor(new Date())]}</Text>
      <View style={styles.row}>
        <Text variant="hero" accessibilityRole="none">
          {me?.name.split(' ')[0] ?? ' '}
        </Text>
        {me?.isPro ? <ProBadge /> : null}
        <Streak />
      </View>
    </View>
  );
}

function Streak() {
  const { colors } = useTheme();
  const days = useStreak().data;
  if (!days) return null;
  return (
    <View
      accessible
      accessibilityLabel={t.streakLabel(days)}
      testID="day-streak"
      style={[styles.streak, { backgroundColor: colors.glass, borderColor: colors.glassLine }]}
    >
      <Flame size={14} color={colors.ink} strokeWidth={2} />
      <Text variant="callout">
        {formatNumber(days)} {t.days(days)}
      </Text>
    </View>
  );
}

/** What was already trained today. A dash is a day that has not started, not a zero. */
function Today() {
  const units = useUnits();
  const now = new Date();
  const done = useActivities('me').data?.filter((a) => isSameDay(new Date(a.startedAt), now)) ?? [];
  const sum = (pick: (activity: (typeof done)[number]) => number | undefined) =>
    done.reduce((total, activity) => total + (pick(activity) ?? 0), 0);
  const km = sum((a) => a.distanceKm);
  const seconds = sum((a) => a.durationSec);
  const kcal = sum((a) => a.calories);
  return (
    <View style={styles.today}>
      <Text variant="label" color="muted">
        {t.now}
      </Text>
      <StatRow
        size="metric"
        testID="day-numbers"
        stats={[
          {
            label: t.numbers.km,
            value: km > 0 ? formatNumber(toUnits(km, units), 1) : '—',
            unit: km > 0 ? units : undefined,
          },
          { label: t.numbers.time, value: seconds > 0 ? formatDuration(seconds) : '—' },
          { label: t.numbers.kcal, value: kcal > 0 ? formatNumber(kcal) : '—' },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  text: { gap: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  today: { gap: space.sm },
});
