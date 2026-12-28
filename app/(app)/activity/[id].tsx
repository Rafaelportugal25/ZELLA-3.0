import { EyeOff, Route, Trash2 } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Comparison,
  HeartRate,
  KudosFrom,
  Metrics,
  Pace,
} from '@/components/feature/activity/ActivityDetails';
import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { SafetyButton } from '@/components/feature/safety/SafetyButton';
import { LoadError } from '@/components/feature/LoadError';
import { PostActions } from '@/components/feature/post/PostActions';
import { RecordBadge } from '@/components/feature/post/RecordBadge';
import { WorkoutMedia } from '@/components/feature/post/WorkoutMedia';
import {
  Avatar,
  EmptyState,
  Photo,
  PhotoCard,
  PressableScale,
  Screen,
  Skeleton,
  StatRow,
  Text,
  useToast,
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useActivity, useDeleteActivity, useMe, useShareRoute } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useIsReal } from '@/hooks/use-auth';
import { useUnits } from '@/hooks/use-units';
import { activityMetrics } from '@/lib/metrics';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatDay, formatTime } from '@/lib/dates';
import { isServiceError, type ActivityView, type PostView } from '@/services';
import { layout, radius, space } from '@/theme';

const t = copy.activity;

export default function ActivityScreen() {
  const router = useAppRouter();
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const activity = useActivity(id);
  return (
    <Screen
      name="activity"
      header={{
        title: activity.data ? sports[activity.data.sport].name : t.title,
        onBack: goBack,
        actions: activity.data ? (
          <WorkoutMenu activity={activity.data} onRemoved={goBack} />
        ) : undefined,
      }}
      contentStyle={styles.page}
    >
      {activity.data ? (
        <Workout activity={activity.data} />
      ) : isServiceError(activity.error, 'not_found') ? (
        <EmptyState
          {...t.notFound}
          cta={{ label: copy.common.goHome, onPress: () => router.dismissTo('/home') }}
        />
      ) : activity.isError ? (
        <LoadError onRetry={() => activity.refetch()} />
      ) : (
        <>
          <Skeleton height={260} round={radius.lg} />
          <Skeleton height={28} width="80%" />
          <Skeleton height={150} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

/** Mine can be erased, and its route shown; the ones of others, reported. */
function WorkoutMenu({ activity, onRemoved }: { activity: ActivityView; onRemoved: () => void }) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const myId = useMe().data?.id;
  const { mutateAsync: remove } = useDeleteActivity();
  const { mutateAsync: shareRoute } = useShareRoute();
  const { id, author, post, route, isRouteShared } = activity;
  const isMine = author.id === myId;
  const failed = (error: unknown) => showToast(errorText(error), 'error');
  if (!isMine) {
    // A workout is reported by its post.
    return post ? (
      <SafetyButton target="post" id={post.id} person={author} onBlocked={onRemoved} />
    ) : null;
  }
  const m = t.menu;
  return (
    <SafetyButton
      isOthers={false}
      target="post"
      id={id}
      rows={[
        ...(route
          ? [
              {
                id: 'route',
                icon: isRouteShared ? EyeOff : Route,
                title: isRouteShared ? m.hideRoute : m.shareRoute,
                text: isRouteShared ? m.hideRouteText : m.shareRouteText,
                onPress: () =>
                  void shareRoute({ id, on: !isRouteShared }).then(
                    () => showToast(isRouteShared ? m.routeOff : m.routeOn),
                    failed,
                  ),
              },
            ]
          : []),
        {
          id: 'remove',
          icon: Trash2,
          title: m.remove,
          text: m.removeText,
          onPress: () =>
            confirm({
              title: m.ask,
              text: m.warning,
              action: m.remove,
              cancel: copy.blocked.keep,
              onConfirm: () =>
                void remove(id).then(() => {
                  onRemoved();
                  showToast(m.removed);
                }, failed),
            }),
        },
      ]}
    />
  );
}

function Workout({ activity }: { activity: ActivityView }) {
  const router = useAppRouter();
  const units = useUnits();
  const isReal = useIsReal();
  const { author, post } = activity;
  const [first, ...others] = activity.photos ?? [];
  const details = [
    `${formatDay(activity.startedAt)}, ${formatTime(activity.startedAt)}`,
    activity.neighborhood,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <>
      {first ? (
        <PhotoCard
          seed={first}
          sport={activity.sport}
          style={styles.cover}
          panel={<StatRow stats={activityMetrics(activity, units).slice(0, 3)} />}
        />
      ) : null}
      {!first || (isReal ? activity.route : sports[activity.sport].hasRoute) ? (
        <View style={styles.media}>
          <WorkoutMedia activity={activity} tall />
        </View>
      ) : null}
      <View style={styles.intro}>
        {activity.recordLabel ? <RecordBadge label={activity.recordLabel} /> : null}
        <Text variant="title">{activity.title}</Text>
        <PressableScale
          onPress={() => router.push(`/profile/${author.id}`)}
          accessibilityLabel={author.name}
          style={styles.author}
        >
          <Avatar id={author.id} name={author.name} />
          <View style={styles.flex}>
            <Text variant="headline">{author.name}</Text>
            <Text variant="callout" color="muted">
              {details}
            </Text>
          </View>
        </PressableScale>
        {activity.description ? <Text>{activity.description}</Text> : null}
      </View>
      {others.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.photos}
          contentContainerStyle={styles.photosContent}
          testID="activity-photos"
        >
          {others.map((seed, i, all) => (
            <View
              key={seed}
              accessible
              accessibilityRole="image"
              accessibilityLabel={copy.post.photo(i + 1, all.length)}
              style={styles.photo}
            >
              <Photo sport={activity.sport} seed={seed} thumb />
            </View>
          ))}
        </ScrollView>
      ) : null}
      {post ? <Reactions activity={activity} post={post} /> : null}
      <Metrics activity={activity} />
      <Pace activity={activity} />
      <HeartRate activity={activity} />
      <Comparison activity={activity} />
      <Text variant="callout" color="muted" align="center">
        {t.sources[activity.source]}
      </Text>
    </>
  );
}

function Reactions({ activity, post }: { activity: ActivityView; post: PostView }) {
  const [picking, setPicking] = useState(false);
  return (
    <View>
      <KudosFrom people={activity.kudosFrom} total={post.kudosCount} />
      <PostActions post={post} picking={picking} onPickingChange={setPicking} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.lg },
  cover: { height: 380 },
  media: { height: 260, borderRadius: radius.lg, overflow: 'hidden' },
  photos: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  photosContent: { paddingHorizontal: layout.gutter, gap: space.sm },
  photo: { width: 168, height: 156, borderRadius: radius.md, overflow: 'hidden' },
  intro: { gap: space.md },
  author: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
