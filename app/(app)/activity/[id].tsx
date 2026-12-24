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
} from '@/components/ui';
import { sports } from '@/data/sports';
import { useActivity } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useUnits } from '@/hooks/use-units';
import { activityMetrics } from '@/lib/metrics';
import { copy } from '@/lib/copy';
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

function Workout({ activity }: { activity: ActivityView }) {
  const router = useAppRouter();
  const units = useUnits();
  const { author, post } = activity;
  const [first, ...others] = activity.photos ?? [];
  const details = [
    `${formatDay(activity.startedAt)}, ${formatTime(activity.startedAt)}`,
    activity.neighborhood,
  ].join(' · ');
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
      {!first || sports[activity.sport].hasRoute ? (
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
