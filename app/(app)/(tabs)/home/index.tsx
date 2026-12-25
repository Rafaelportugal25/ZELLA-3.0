import { Bell, MessageCircle, Search, UsersRound } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { HomeHero } from '@/components/feature/home/Hero';
import { Pulse } from '@/components/feature/home/Pulse';
import { Shortcuts } from '@/components/feature/home/Shortcuts';
import { StoryRow } from '@/components/feature/home/StoryRow';
import { YourDay } from '@/components/feature/home/YourDay';
import { LoadError } from '@/components/feature/LoadError';
import { MaybeKnow } from '@/components/feature/people/MaybeKnow';
import { PostCard } from '@/components/feature/post/PostCard';
import { PostSkeleton } from '@/components/feature/post/PostSkeleton';
import {
  Avatar,
  EmptyState,
  IconButton,
  ListScreen,
  PressableScale,
  SegmentedControl,
  Text,
  useToast,
} from '@/components/ui';
import {
  useFeed,
  useMe,
  useNotifications,
  useRefreshHome,
  useRequests,
  useRetryFailed,
  useThreads,
} from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useDuePaywall } from '@/hooks/use-paywall';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { space } from '@/theme';

const t = copy.home;
/** The race may come from the first steps, and a challenge ends with a post in the feed. */
const TRIGGERS = ['goal_race', 'challenge_done'] as const;
type Tab = keyof typeof t.tabs;
const tabs = (['forYou', 'following', 'pulse'] as const).map((value) => ({
  value,
  label: t.tabs[value],
}));

/** Position of the post that comes before the suggestions of people. */
const PEOPLE_AFTER = 2;

export default function Home() {
  const { showToast } = useToast();
  const refresh = useRefreshHome();
  const retry = useRetryFailed();
  useDuePaywall(TRIGGERS);
  const [tab, setTab] = useState<Tab>('forYou');
  const wantsMore = useRef(false);
  const [refreshing, setRefreshing] = useState(false);
  const feed = useFeed(tab === 'following' ? 'following' : 'forYou');
  const isPulse = tab === 'pulse';
  const posts = isPulse ? [] : (feed.data?.pages.flatMap((page) => page.items) ?? []);

  // The list asks for more only once per length. If it asks while the feed refreshes, it waits here.
  const { hasNextPage, isFetching, fetchNextPage } = feed;
  useEffect(() => {
    if (!wantsMore.current || isFetching) return;
    wantsMore.current = false;
    if (hasNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetching]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
      showToast(t.refreshed);
    } catch (error) {
      showToast(errorText(error), 'error');
    }
    setRefreshing(false);
  };

  return (
    <ListScreen
      name="home"
      withTabBar
      header={{ leading: <Me />, center: <View />, actions: <Actions /> }}
      data={posts}
      keyExtractor={(post) => post.id}
      renderItem={({ item, index }) =>
        tab === 'forYou' && index === PEOPLE_AFTER ? (
          <View style={styles.people}>
            <PostCard post={item} />
            <MaybeKnow />
          </View>
        ) : (
          <PostCard post={item} />
        )
      }
      contentStyle={styles.list}
      onEndReached={() => {
        if (isPulse) return;
        if (isFetching) wantsMore.current = true;
        else if (hasNextPage) void fetchNextPage();
      }}
      onRefresh={() => void onRefresh()}
      refreshing={refreshing}
      ListHeaderComponent={
        <View style={styles.top}>
          <HomeHero />
          <YourDay />
          <Shortcuts />
          <StoryRow />
          <SegmentedControl
            options={tabs}
            value={tab}
            onChange={setTab}
            accessibilityLabel={t.tabsLabel}
          />
        </View>
      }
      ListEmptyComponent={
        isPulse ? (
          <Pulse />
        ) : feed.isError ? (
          <LoadError onRetry={() => void retry()} />
        ) : feed.isPending ? (
          <PostSkeleton />
        ) : (
          <NoPosts />
        )
      }
      ListFooterComponent={
        posts.length === 0 ? undefined : feed.isFetchNextPageError ? (
          <LoadError onRetry={() => feed.fetchNextPage()} />
        ) : feed.hasNextPage ? (
          <View style={styles.more}>
            <PostSkeleton />
          </View>
        ) : (
          <Text color="muted" align="center" style={styles.more}>
            {t.end}
          </Text>
        )
      }
    />
  );
}

function Me() {
  const router = useAppRouter();
  const me = useMe().data;
  return (
    <PressableScale
      onPress={() => router.push('/profile/me')}
      accessibilityLabel={t.profile}
      testID="home-profile"
      hitSlop={2}
    >
      <Avatar id={me?.id ?? 'me'} name={me?.name ?? 'Z'} />
    </PressableScale>
  );
}

function Actions() {
  const router = useAppRouter();
  const notifications = useNotifications().data?.filter((n) => !n.read).length;
  const requests = useRequests().data?.length;
  const messages = useThreads().data?.reduce((sum, thread) => sum + thread.unread, 0);
  return (
    <>
      <IconButton
        variant="onPhoto"
        icon={Search}
        label={t.search}
        testID="home-search"
        onPress={() => router.push('/search')}
      />
      <IconButton
        variant="onPhoto"
        icon={Bell}
        label={t.notifications}
        badge={notifications}
        testID="home-notifications"
        onPress={() => router.push('/notifications')}
      />
      <IconButton
        variant="onPhoto"
        icon={UsersRound}
        label={copy.people.open}
        badge={requests}
        testID="home-people"
        onPress={() => router.push('/people')}
      />
      <IconButton
        variant="onPhoto"
        icon={MessageCircle}
        label={t.messages}
        badge={messages}
        testID="home-messages"
        onPress={() => router.push('/messages')}
      />
    </>
  );
}

function NoPosts() {
  const router = useAppRouter();
  const { title, text, cta } = t.emptyFollowing;
  return (
    <EmptyState
      title={title}
      text={text}
      cta={{ label: cta, onPress: () => router.push('/people') }}
    />
  );
}

const styles = StyleSheet.create({
  // The photo of the hero goes up to the top of the screen, under the header.
  list: { paddingTop: 0 },
  top: { gap: space.xxl, paddingBottom: space.lg },
  people: { gap: space.xl },
  more: { marginTop: space.lg },
});
