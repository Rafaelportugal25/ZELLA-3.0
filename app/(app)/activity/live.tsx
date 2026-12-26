import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { Flag, Heart, Pause, Play, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { SportPicker } from '@/components/feature/create/SportPicker';
import { useConfirm } from '@/components/feature/create/use-leave-guard';
import {
  Card,
  IconAction,
  MetricTile,
  Photo,
  Screen,
  Text,
  useFrameSize,
  useToast,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useMe } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { ZONE_STARTS } from '@/lib/activity';
import { useIsReal } from '@/hooks/use-auth';
import { useTrackingState } from '@/hooks/use-tracking';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { formatDuration, formatNumber, paceIn, toUnits } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { heroSeed } from '@/lib/photos';
import { liveStats, type LiveStats } from '@/lib/live';
import { paceNow } from '@/lib/track';
import { elapsedMs, live, useLive } from '@/store/live';
import { fonts, gradients, space, ThemeScope, useTheme } from '@/theme';
import { SportId } from '@/types/models';

const t = copy.live;
const gps = Platform.OS === 'web' ? t.gpsWeb : t.gps;

/** The time now, updated while the clock runs. */
function useNow(running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [running]);
  return now;
}

/** Always dark: it is read at arm's length, over a photo. */
export default function ActivityLiveScreen() {
  return (
    <ThemeScope scheme="dark">
      <Live />
    </ThemeScope>
  );
}

function Live() {
  const router = useAppRouter();
  const goBack = useGoBack();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ sport?: string; title?: string }>();
  const me = useMe().data;
  const session = useLive((s) => s.session);
  const [picked, setPicked] = useState<SportId | null>(
    () => SportId.safeParse(params.sport).data ?? null,
  );

  const running = Boolean(session && session.runningSince !== null);
  const now = useNow(running);
  const sport = session?.sport ?? picked ?? me?.sports[0] ?? 'run';
  const sec = session ? Math.floor(elapsedMs(session, now) / 1000) : 0;
  const isReal = useIsReal();
  const tracking = useTrackingState();
  const track = session?.track;
  const stats: LiveStats | null = !session
    ? null
    : !isReal
      ? liveStats(sport, session.seed, sec)
      : track
        ? { distanceKm: track.distanceKm, paceSec: paceNow(track, sec) }
        : null;

  const leave = () => {
    goBack();
    if (running) showToast(t.stillCounting);
  };
  const finish = () => {
    live.pause();
    haptic.success();
    router.push('/activity/new?from=live');
  };
  const discard = () =>
    confirm({
      title: t.discardTitle,
      text: t.discardText,
      action: t.discard,
      cancel: t.keep,
      onConfirm: live.discard,
    });

  return (
    <Screen
      name="activity-live"
      header={{ title: t.title, onBack: leave, onPhoto: true }}
      contentStyle={styles.page}
      background={
        <View style={[styles.flex, { backgroundColor: colors.bg }]}>
          <View style={styles.photo}>
            <Photo key={sport} seed={heroSeed(sport)} />
          </View>
          <LinearGradient
            colors={gradients.heroTone}
            style={[StyleSheet.absoluteFill, styles.tone]}
          />
        </View>
      }
    >
      <View style={styles.top}>
        {session ? (
          <Status sport={sport} running={running} />
        ) : (
          <SportPicker
            key={me ? 'ready' : 'loading'}
            value={sport}
            mine={me?.sports ?? []}
            onChange={setPicked}
          />
        )}
        <Clock sec={sec} dim={!running} />
        {session ? null : (
          <Text color="muted" align="center">
            {t.ready}
          </Text>
        )}
      </View>

      {stats ? (
        <Readings sport={sport} stats={stats} running={running} age={me?.age ?? 30} />
      ) : null}

      <View style={styles.bottom}>
        <View style={styles.actions}>
          {session ? (
            <>
              <IconAction icon={Trash2} label={t.discard} testID="live-discard" onPress={discard} />
              {running ? (
                <IconAction
                  variant="primary"
                  size={96}
                  icon={Pause}
                  label={t.pause}
                  testID="live-pause"
                  onPress={() => {
                    haptic.light();
                    live.pause();
                  }}
                />
              ) : (
                <IconAction
                  variant="primary"
                  size={96}
                  icon={Play}
                  label={t.resume}
                  testID="live-resume"
                  onPress={() => {
                    haptic.light();
                    live.resume();
                  }}
                />
              )}
              <IconAction icon={Flag} label={t.finish} testID="live-finish" onPress={finish} />
            </>
          ) : (
            <IconAction
              variant="primary"
              size={96}
              icon={Play}
              label={t.start}
              testID="live-start"
              onPress={() => {
                haptic.light();
                // The title of the plan only fits the sport of the plan.
                live.start(sport, sport === params.sport ? params.title : undefined);
              }}
            />
          )}
        </View>
        <Text variant="callout" color="muted" align="center">
          {!isReal ? t.simulated : sports[sport].hasRoute ? gps[tracking] : t.timeOnly}
        </Text>
      </View>
    </Screen>
  );
}

function Status({ sport, running }: { sport: SportId; running: boolean }) {
  const { colors } = useTheme();
  const { icon: Icon, name } = sports[sport];
  return (
    <View style={styles.status} testID="live-status">
      <Icon size={20} color={colors.ink} strokeWidth={1.75} />
      <Text variant="headline">{name}</Text>
      <View style={[styles.dot, { backgroundColor: running ? colors.blue : colors.muted }]} />
      <Text variant="headline" color="muted">
        {running ? t.recording : t.paused}
      </Text>
    </View>
  );
}

/** As big as the frame allows: 5 characters below one hour, 7 or 8 after it. */
function Clock({ sec, dim }: { sec: number; dim: boolean }) {
  const { width } = useFrameSize();
  const text = sec >= 3600 ? formatDuration(sec) : formatDuration(sec).padStart(5, '0');
  const size = Math.round(
    (Math.min(width, 430) - 40) /
      [...text].reduce((sum, char) => sum + (char === ':' ? 0.34 : 0.62), 0),
  );
  return (
    <Text
      maxFontSizeMultiplier={1}
      numberOfLines={1}
      align="center"
      color={dim ? 'muted' : 'ink'}
      testID="live-clock"
      style={[styles.clock, { fontSize: size, lineHeight: Math.round(size * 1.02) }]}
    >
      {text}
    </Text>
  );
}

function Readings({
  sport,
  stats,
  running,
  age,
}: {
  sport: SportId;
  stats: LiveStats;
  running: boolean;
  age: number;
}) {
  const { distanceKm, paceSec, hr } = stats;
  const units = useUnits();
  const { metrics } = sports[sport];
  const isSwim = sport === 'swim';
  const zone =
    hr === undefined
      ? 0
      : Math.max(
          0,
          ZONE_STARTS.findLastIndex((start) => hr >= start * (220 - age)),
        );
  return (
    <View style={styles.readings}>
      {distanceKm === undefined ? null : (
        <View style={styles.pair}>
          <MetricTile
            label={copy.metrics.distance}
            value={
              isSwim ? formatNumber(distanceKm * 1000) : formatNumber(toUnits(distanceKm, units), 2)
            }
            unit={isSwim ? 'm' : units}
            testID="live-distance"
          />
          {metrics.includes('speed') ? (
            <MetricTile
              label={t.speed}
              value={running && paceSec ? formatNumber(3600 / paceIn(paceSec, units), 1) : '–'}
              unit={`${units}/h`}
            />
          ) : (
            <MetricTile
              label={t.pace}
              value={
                running && paceSec
                  ? formatDuration(isSwim ? paceSec / 10 : paceIn(paceSec, units))
                  : '–'
              }
              unit={isSwim ? '/100 m' : `/${units}`}
            />
          )}
        </View>
      )}
      {hr === undefined ? null : (
        <Card style={styles.heart}>
          <Pulse hr={hr} running={running} />
          <View style={styles.flex}>
            <Text variant="callout" color="muted">
              {t.hr}
            </Text>
            <Text variant="callout">{t.zone(zone + 1, copy.activity.zoneNames[zone])}</Text>
          </View>
          <Text variant="metric" testID="live-hr">
            {hr}{' '}
            <Text variant="callout" color="muted">
              bpm
            </Text>
          </Text>
        </Card>
      )}
    </View>
  );
}

/** Beats at the rhythm of the heart. */
function Pulse({ hr, running }: { hr: number; running: boolean }) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  // In steps of 10, so the beat does not start again every second.
  const beat = 60_000 / (Math.round(hr / 10) * 10);
  useEffect(() => {
    if (!running) return;
    scale.set(
      withRepeat(
        withSequence(
          withTiming(1.22, { duration: beat * 0.25 }),
          withTiming(1, { duration: beat * 0.75 }),
        ),
        -1,
      ),
    );
    return () => {
      cancelAnimation(scale);
      scale.set(1);
    };
  }, [beat, running, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={style}>
      <Heart size={28} color={colors.blueText} fill={colors.blueText} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { justifyContent: 'space-between', gap: space.xl },
  photo: { ...StyleSheet.absoluteFill, opacity: 0.2 },
  tone: { opacity: 0.6 },
  top: { gap: space.xl, paddingTop: space.lg },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    height: 46,
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginLeft: space.sm },
  clock: { fontFamily: fonts.tight, fontVariant: ['tabular-nums'], letterSpacing: -1 },
  readings: { gap: space.md },
  pair: { flexDirection: 'row', gap: space.md },
  heart: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  bottom: { gap: space.xl },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly' },
});
