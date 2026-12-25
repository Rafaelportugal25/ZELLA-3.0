import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { ActivityMap, Photo, RouteMap, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { createRandom } from '@/lib/random';
import { gradients, radius, space, ThemeScope, useTheme, scrimStops } from '@/theme';
import type { Activity } from '@/types/models';

const t = copy.activity;

/** The parts a workout without a route is made of. */
function partsOf({ stations, sets, matches }: Activity): { count: number; label: string } | null {
  if (stations) return { count: stations, label: t.stations(stations) };
  if (matches) return { count: sets ?? matches, label: t.matches(matches) };
  if (sets) return { count: sets, label: t.sets(sets) };
  return null;
}

/** The route, or one bar per station or set over a photo. Fills its parent. */
export function WorkoutMedia({
  activity,
  tall = false,
}: {
  activity: Activity & { route?: number[][] };
  tall?: boolean;
}) {
  const sport = sports[activity.sport];
  const isReal = useIsReal();
  if (activity.route && activity.route.length > 1) {
    return <RouteMap route={activity.route} accessibilityLabel={t.map} />;
  }
  // Without a route of its own, a real workout shows a photo of the sport and not a made up map.
  if (sport.hasRoute && !isReal) {
    return (
      <ActivityMap
        activityId={activity.id}
        accessibilityLabel={t.map}
        shape={tall ? 'tall' : 'wide'}
      />
    );
  }
  const parts = partsOf(activity);
  const random = createRandom(`parts:${activity.id}`);
  return (
    <ThemeScope scheme="dark">
      <Photo sport={activity.sport} seed={activity.id} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>
        <Text variant="headline">{parts?.label ?? sport.name}</Text>
        {parts ? (
          <Bars heights={Array.from({ length: parts.count }, () => random.between(0.4, 1))} />
        ) : null}
      </View>
    </ThemeScope>
  );
}

function Bars({ heights }: { heights: number[] }) {
  const { colors } = useTheme();
  return (
    <View aria-hidden style={styles.bars}>
      {heights.map((height, i) => (
        <View key={i} style={[styles.slot, { backgroundColor: colors.glass }]}>
          <View style={[styles.bar, { height: `${height * 100}%`, backgroundColor: colors.ink }]} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'flex-end', padding: space.lg, gap: space.md },
  bars: { flexDirection: 'row', gap: space.xs, height: 48 },
  slot: {
    flex: 1,
    maxWidth: 20,
    borderRadius: radius.pill,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  bar: { borderRadius: radius.pill },
});
