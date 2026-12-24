import { LinearGradient } from 'expo-linear-gradient';
import type { Href } from 'expo-router';
import { ChevronRight, Headphones, Pause, Play, Trophy } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  AvatarStack,
  Button,
  Card,
  PressableScale,
  ProgressBar,
  SportImage,
  Text,
  useFrameSize,
} from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import { activityMetrics } from '@/lib/metrics';
import type { PostView } from '@/services';
import { fonts, gradients, layout, radius, space, ThemeScope, useTheme } from '@/theme';
import type { SportId } from '@/types/models';

import { PostPhoto } from '../PostPhoto';
import { AchievementArt } from './AchievementArt';
import { useArticle } from './Article';
import { RecordBadge } from './RecordBadge';
import { TapArea } from './TapArea';
import { WorkoutMedia } from './WorkoutMedia';

const t = copy.post;

export interface PostBodyProps {
  post: PostView;
  /** On the post's own screen there is nothing else to open. */
  full?: boolean;
  onKudos: () => void;
  onHold: () => void;
}

/** The part of the card that changes with the type of post. */
export function PostBody({ post, ...taps }: PostBodyProps) {
  switch (post.type) {
    case 'workout':
      return <Workout post={post} {...taps} />;
    case 'achievement':
      return <Achievement post={post} {...taps} />;
    case 'checkin':
      return <CheckIn post={post} {...taps} />;
    case 'photo':
      return post.images.length > 0 ? <Photos post={post} images={post.images} {...taps} /> : null;
    case 'news':
      return <NewsBody post={post} {...taps} />;
    case 'media':
      return <Media title={post.title} by={post.by} kind={post.kind} minutes={post.minutes} />;
    case 'community':
      return <Community post={post} />;
  }
}

function Workout({ post, onKudos, onHold }: PostBodyProps) {
  const router = useAppRouter();
  const units = useUnits();
  const { activity } = post;
  if (!activity) return null;
  return (
    <View style={styles.stack}>
      <View style={styles.titleRow}>
        <Text variant="h2" style={styles.fill}>
          {activity.title}
        </Text>
        {activity.recordLabel ? <RecordBadge label={activity.recordLabel} /> : null}
      </View>
      {activity.photos ? (
        <Slides
          testID={`media-${post.id}`}
          onKudos={onKudos}
          onHold={onHold}
          slides={[
            {
              key: 'workout',
              label: `${t.open} ${activity.title}`,
              onOpen: () => router.push(`/activity/${activity.id}`),
              content: <WorkoutMedia activity={activity} tall />,
            },
            ...photoSlides(
              post,
              activity.sport,
              activity.photos,
              `/activity/${activity.id}`,
              router,
            ),
          ]}
        />
      ) : (
        <TapArea
          accessibilityLabel={`${t.open} ${activity.title}`}
          onOpen={() => router.push(`/activity/${activity.id}`)}
          onKudos={onKudos}
          onHold={onHold}
          testID={`media-${post.id}`}
          style={[styles.media, styles.map]}
        >
          <WorkoutMedia activity={activity} />
        </TapArea>
      )}
      <View style={styles.metrics}>
        {activityMetrics(activity, units)
          .slice(0, 3)
          .map(({ id, label, value, unit }) => (
            <View key={id} style={styles.fill} accessible>
              <Text variant="caption" color="muted">
                {label}
              </Text>
              <Text variant="statSm" style={styles.metric} numberOfLines={1}>
                {value}
                {unit ? (
                  <Text variant="caption" color="muted">
                    {' '}
                    {unit}
                  </Text>
                ) : null}
              </Text>
            </View>
          ))}
      </View>
    </View>
  );
}

function Achievement({ post, full, onKudos, onHold }: PostBodyProps) {
  const router = useAppRouter();
  if (post.type !== 'achievement') return null;
  return (
    <TapArea
      accessibilityLabel={`${t.achievement}. ${post.title}`}
      onOpen={full ? undefined : () => router.push(`/post/${post.id}`)}
      onKudos={onKudos}
      onHold={onHold}
      testID={`media-${post.id}`}
      style={styles.media}
    >
      <AchievementArt title={post.title} />
    </TapArea>
  );
}

function CheckIn({ post, onKudos, onHold }: PostBodyProps) {
  const router = useAppRouter();
  const { event, community, companions = [] } = post;
  if (post.type !== 'checkin' || !event) return null;
  return (
    <View style={styles.stack}>
      <TapArea
        accessibilityLabel={`${t.open} ${event.name}`}
        onOpen={() => router.push(`/event/${event.id}`)}
        onKudos={onKudos}
        onHold={onHold}
        testID={`media-${post.id}`}
        style={[styles.media, styles.photo]}
      >
        <SportImage
          sport={event.sport}
          seed={event.id}
          landscape={event.city === 'rj' ? 'rio' : 'sao_paulo'}
          runners={event.sport === 'run' ? 3 : 0}
        />
        <LinearGradient colors={gradients.photoScrim} style={StyleSheet.absoluteFill} />
        <ThemeScope scheme="dark">
          <View style={styles.caption}>
            <Text variant="caption">{t.checkedIn(post.author.name.split(' ')[0])}</Text>
            <Text variant="h2">{event.name}</Text>
            <Text variant="caption">{event.venue}</Text>
          </View>
        </ThemeScope>
      </TapArea>
      <View style={styles.together}>
        {companions.length > 0 ? <AvatarStack people={companions} /> : null}
        <View style={styles.fill}>
          {companions.length > 0 ? (
            <Text variant="caption">{t.withPeople(companions.length)}</Text>
          ) : null}
          {community ? (
            <Text variant="caption" color="goodText">
              {t.points(post.points)} {community.name}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Photos({ post, images, full, onKudos, onHold }: PostBodyProps & { images: string[] }) {
  const router = useAppRouter();
  if (post.type !== 'photo') return null;
  return (
    <Slides
      testID={`media-${post.id}`}
      onKudos={onKudos}
      onHold={onHold}
      slides={photoSlides(post, post.sport, images, full ? undefined : `/post/${post.id}`, router)}
    />
  );
}

interface Slide {
  key: string;
  label: string;
  content: ReactNode;
  onOpen?: () => void;
}

const photoSlides = (
  { author }: PostView,
  sport: SportId,
  images: string[],
  href: Href | undefined,
  router: ReturnType<typeof useAppRouter>,
): Slide[] =>
  images.map((seed, i) => ({
    key: seed,
    label: [href ? `${t.open}. ` : '', t.photo(i + 1, images.length)].join(''),
    onOpen: href ? () => router.push(href) : undefined,
    content: (
      <PostPhoto
        sport={sport}
        seed={seed}
        shape="square"
        landscape={i === 0 ? (author.city === 'rj' ? 'rio' : 'sao_paulo') : undefined}
        runners={sport === 'run' ? (i === 0 ? 3 : 1) : 0}
      />
    ),
  }));

/** One or more pictures side by side, with dots. */
function Slides({
  slides,
  testID,
  onKudos,
  onHold,
}: Pick<PostBodyProps, 'onKudos' | 'onHold'> & { slides: Slide[]; testID: string }) {
  const { colors } = useTheme();
  // The card has a 1 pt border on each side, besides its padding.
  const width = useFrameSize().width - (layout.gutter + space.lg + 1) * 2;
  const [index, setIndex] = useState(0);
  return (
    <View style={styles.stack}>
      <View style={[styles.media, { height: width * 0.92 }]}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={({ nativeEvent }) => setIndex(Math.round(nativeEvent.contentOffset.x / width))}
        >
          {slides.map(({ key, label, content, onOpen }, i) => (
            <TapArea
              key={key}
              accessibilityLabel={label}
              onOpen={onOpen}
              onKudos={onKudos}
              onHold={onHold}
              testID={i === 0 ? testID : undefined}
              style={{ width, height: '100%' }}
            >
              {content}
            </TapArea>
          ))}
        </ScrollView>
      </View>
      {slides.length > 1 ? (
        <View aria-hidden style={styles.dots}>
          {slides.map(({ key }, i) => (
            <View
              key={key}
              style={[styles.dot, { backgroundColor: i === index ? colors.brand : colors.track }]}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function NewsBody({ post, onKudos, onHold }: PostBodyProps) {
  const openArticle = useArticle();
  const { news } = post;
  if (!news) return null;
  return (
    <TapArea
      accessibilityLabel={`${t.open} ${news.title}`}
      onOpen={() => openArticle(news)}
      onKudos={onKudos}
      onHold={onHold}
      testID={`media-${post.id}`}
      style={styles.stack}
    >
      <View style={[styles.media, styles.newsImage]}>
        <SportImage sport={news.sport} seed={news.id} />
      </View>
      <Text variant="overline" color="brandText">
        {copy.pulse.sections[news.section]}
      </Text>
      <Text variant="h2">{news.title}</Text>
      <Text variant="caption" color="muted">
        {t.readTime(news.minutes)} · {copy.pulse.demo}
      </Text>
    </TapArea>
  );
}

const PREVIEW_MS = 30_000;

function Media({
  title,
  by,
  kind,
  minutes,
}: {
  title: string;
  by: string;
  kind: 'podcast' | 'book';
  minutes: number;
}) {
  const { colors } = useTheme();
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setPlaying(false), PREVIEW_MS);
    return () => clearTimeout(timer);
  }, [playing]);

  return (
    <Card variant="raised" style={styles.mediaCard}>
      <View style={styles.together}>
        <View style={styles.cover}>
          <LinearGradient colors={gradients.cover} style={StyleSheet.absoluteFill} />
          <ThemeScope scheme="dark">
            <View>
              <CoverMark isBook={kind === 'book'} title={title} />
            </View>
          </ThemeScope>
        </View>
        <View style={styles.fill}>
          <Text variant="overline" color="muted">
            {t[kind]} · {t.minutes(minutes)}
          </Text>
          <Text variant="h3">{title}</Text>
          <Text variant="caption" color="muted">
            {by}
          </Text>
        </View>
      </View>
      {playing ? (
        <View style={styles.playing}>
          <ProgressBar label={t.playing} value={1} durationMs={PREVIEW_MS} />
          <Text variant="caption" color="muted">
            {t.playing}
          </Text>
        </View>
      ) : null}
      <Button
        size="sm"
        variant="outline"
        icon={playing ? Pause : Play}
        label={playing ? t.pause : t.listen}
        style={{ borderColor: colors.muted }}
        onPress={() => setPlaying((now) => !now)}
      />
    </Card>
  );
}

function CoverMark({ isBook, title }: { isBook: boolean; title: string }) {
  const { colors } = useTheme();
  return isBook ? (
    <Text variant="caption" style={styles.coverTitle} numberOfLines={4}>
      {title}
    </Text>
  ) : (
    <Headphones size={28} color={colors.ink} strokeWidth={1.75} />
  );
}

function Community({ post }: { post: PostView }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  if (post.type !== 'community' || !post.community) return null;
  const { id, name } = post.community;
  return (
    <PressableScale
      onPress={() => router.push(`/community/${id}`)}
      accessibilityLabel={`${post.title}. ${t.seeCommunity}`}
      testID={`media-${post.id}`}
      style={[styles.community, { backgroundColor: colors.surfaceRaised }]}
    >
      <Trophy size={24} color={colors.brandText} strokeWidth={1.75} />
      <View style={styles.fill}>
        <Text variant="h3">{post.title}</Text>
        <Text variant="caption" color="muted">
          {name}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.muted} strokeWidth={1.75} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  stack: { gap: space.md },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  media: { borderRadius: radius.inner, overflow: 'hidden' },
  map: { height: 176 },
  photo: { height: 200, justifyContent: 'flex-end' },
  newsImage: { height: 150 },
  caption: { padding: space.lg, gap: 2 },
  metrics: { flexDirection: 'row', gap: space.md },
  metric: { fontSize: 24, lineHeight: 28 },
  together: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  mediaCard: { gap: space.lg },
  cover: {
    width: 72,
    height: 88,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTitle: { padding: space.sm, fontFamily: fonts.bold },
  playing: { gap: space.sm },
  community: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg,
    borderRadius: radius.inner,
  },
});
