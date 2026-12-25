import { LoadMore } from '@/components/feature/LoadMore';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import {
  CalendarPlus,
  Ellipsis,
  Lock,
  MessageCircle,
  Pencil,
  Share2,
  ShieldMinus,
  ShieldPlus,
  Trophy,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChallengeCard, Leaders } from '@/components/feature/challenge/ChallengeCards';
import { JoinButton, membersText } from '@/components/feature/community/CommunityCards';
import { HowButton } from '@/components/feature/community/Ranking';
import { EventRow, PhotoTag } from '@/components/feature/event/EventCards';
import { Bullets, Section } from '@/components/feature/event/EventDetails';
import { EventPhoto } from '@/components/feature/event/EventPhoto';
import { PendingMembers } from '@/components/feature/community/Pending';
import { SafetyButton } from '@/components/feature/safety/SafetyButton';
import { useSafetyMenu } from '@/components/feature/safety/use-safety';
import { LoadError } from '@/components/feature/LoadError';
import { useShareSheet } from '@/components/feature/messages/ShareSheet';
import { PersonLine } from '@/components/feature/people/PersonCard';
import { PostCard } from '@/components/feature/post/PostCard';
import { PostSkeleton } from '@/components/feature/post/PostSkeleton';
import {
  Avatar,
  Card,
  ChipGroup,
  EmptyState,
  IconAction,
  IconButton,
  ListScreen,
  Screen,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import {
  useChallenges,
  useCommunity,
  useCommunityPosts,
  useEvents,
  useLeaderboard,
  useMe,
  useSetModerator,
  useThreads,
} from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { coverOf, sortChallenges } from '@/lib/communities';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatNumber } from '@/lib/format';
import { isServiceError, type CommunityView } from '@/services';
import type { User } from '@/types/models';
import { gradients, layout, radius, space, ThemeScope, useTheme, scrimStops } from '@/theme';

const t = copy.community;
type Tab = keyof typeof t.tabs;
const tabs = (Object.keys(t.tabs) as Tab[]).map((value) => ({ value, label: t.tabs[value] }));

export default function CommunityScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/communities');
  const { id } = useLocalSearchParams<{ id: string }>();
  const community = useCommunity(id);
  if (community.data) return <Community community={community.data} />;
  return (
    <Screen
      name="community"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.loading}
    >
      {isServiceError(community.error, 'not_found') ? (
        <EmptyState
          {...t.notFound}
          cta={{ label: t.toList, onPress: () => router.navigate('/communities') }}
        />
      ) : community.isError ? (
        <LoadError onRetry={() => community.refetch()} />
      ) : (
        <>
          <Skeleton height={220} round={radius.xl} />
          <Skeleton height={46} round={radius.pill} />
          <PostSkeleton />
        </>
      )}
    </Screen>
  );
}

function Community({ community }: { community: CommunityView }) {
  const router = useAppRouter();
  const goBack = useGoBack('/communities');
  const openShare = useShareSheet();
  const insets = useSafeAreaInsets();
  const { id, name, role, isPrivate } = community;
  const [tab, setTab] = useState<Tab>('feed');
  const isLocked = isPrivate && role === null;
  const showsFeed = tab === 'feed' && !isLocked;
  const posts = useCommunityPosts(id);
  const chat = useThreads().data?.find((thread) => thread.communityId === id);

  const invite = () =>
    openShare({
      attachment: { kind: 'community', id },
      text: t.shareText(name),
      path: `/community/${id}`,
    });

  return (
    <ListScreen
      name="community"
      header={{
        onPhoto: true,
        onBack: goBack,
        actions: (
          <>
            {chat ? (
              <IconButton
                variant="onPhoto"
                icon={MessageCircle}
                label={t.chat}
                badge={chat.unread}
                testID="community-chat"
                onPress={() => router.push(`/messages/${chat.id}`)}
              />
            ) : null}
            <IconButton
              variant="onPhoto"
              icon={Share2}
              label={t.share}
              testID="community-share"
              onPress={invite}
            />
            {role === 'founder' ? null : <SafetyButton onPhoto target="community" id={id} />}
          </>
        ),
      }}
      contentStyle={{ paddingTop: 0 }}
      data={showsFeed ? (posts.data ?? []) : []}
      keyExtractor={(post) => post.id}
      renderItem={({ item }) => <PostCard post={item} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Hero community={community} top={insets.top + layout.headerHeight} />
          <Stats community={community} />
          {role === 'founder' ? <FounderActions id={id} onInvite={invite} /> : null}
          <PendingMembers community={community} />
          {isLocked ? (
            <Locked />
          ) : (
            <ChipGroup
              options={tabs}
              value={[tab]}
              onToggle={setTab}
              accessibilityLabel={t.tabsLabel}
              style={styles.edge}
              contentStyle={styles.edgeContent}
            />
          )}
        </View>
      }
      ListEmptyComponent={
        showsFeed ? (
          posts.isError ? (
            <LoadError onRetry={() => posts.refetch()} />
          ) : posts.data ? (
            <EmptyState
              title={t.noPosts.title}
              text={t.noPosts.text}
              cta={{ label: t.noPosts.cta, onPress: () => router.push('/activity/new') }}
            />
          ) : (
            <PostSkeleton />
          )
        ) : isLocked || tab === 'about' ? (
          <About community={community} />
        ) : tab === 'events' ? (
          <Events community={community} />
        ) : tab === 'challenges' ? (
          <Challenges community={community} />
        ) : tab === 'ranking' ? (
          <InternalRanking id={id} />
        ) : (
          <Members community={community} />
        )
      }
    />
  );
}

function Hero({ community, top }: { community: CommunityView; top: number }) {
  const { id, name, kind, city, neighborhood, isPrivate } = community;
  return (
    <View style={[styles.hero, { paddingTop: top + space.xxxl }]}>
      <EventPhoto event={coverOf(community)} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <View style={styles.tags}>
          <PhotoTag label={copy.communities.kinds[kind]} />
          {isPrivate ? <PhotoTag label={copy.communities.isPrivate} /> : null}
        </View>
        <View style={styles.identity}>
          <Avatar id={id} name={name} size="lg" />
          <View style={styles.flex}>
            <Text
              variant="title"
              accessibilityRole="header"
              testID="community-name"
              numberOfLines={2}
            >
              {name}
            </Text>
            <Text variant="callout">{`${neighborhood}, ${cities[city].name}`}</Text>
          </View>
        </View>
      </ThemeScope>
    </View>
  );
}

function Stats({ community }: { community: CommunityView }) {
  const { memberCount, activeMembers, position, isPrivate } = community;
  const stats = [
    [formatNumber(memberCount), t.stats.members(memberCount === 1)],
    [formatNumber(activeMembers), t.stats.active(activeMembers === 1)],
    [`${position}º`, t.stats.position],
  ];
  return (
    <View style={styles.stats}>
      {stats.map(([value, label]) => (
        <View key={label} accessible accessibilityLabel={`${value} ${label}`}>
          <Text variant="metric">{value}</Text>
          <Text variant="callout" color="muted">
            {label}
          </Text>
        </View>
      ))}
      <View style={styles.join}>
        <JoinButton community={community} variant="primary" size={isPrivate ? 'sm' : 'md'} />
      </View>
    </View>
  );
}

function FounderActions({ id, onInvite }: { id: string; onInvite: () => void }) {
  const router = useAppRouter();
  const actions = [
    {
      id: 'event',
      icon: CalendarPlus,
      label: t.createEvent,
      onPress: () => router.push(`/event/new?community=${id}`),
    },
    {
      id: 'challenge',
      icon: Trophy,
      label: t.createChallenge,
      onPress: () => router.push(`/challenge/new?community=${id}`),
    },
    {
      id: 'edit',
      icon: Pencil,
      label: t.edit,
      onPress: () => router.push(`/community/new?edit=${id}`),
    },
    { id: 'invite', icon: Share2, label: t.invite, onPress: onInvite },
  ];
  return (
    <View style={styles.actions}>
      {actions.map(({ id: action, icon, label, onPress }) => (
        <IconAction
          key={action}
          icon={icon}
          label={label}
          testID={`founder-${action}`}
          onPress={onPress}
        />
      ))}
    </View>
  );
}

function Locked() {
  const { colors } = useTheme();
  return (
    <Card style={styles.locked} testID="community-locked">
      <Lock size={22} color={colors.muted} strokeWidth={1.75} />
      <View style={styles.flex}>
        <Text variant="headline">{t.locked.title}</Text>
        <Text variant="callout" color="muted">
          {t.locked.text}
        </Text>
      </View>
    </Card>
  );
}

const Rows = () => (
  <View style={styles.list}>
    {[1, 2, 3].map((i) => (
      <Skeleton key={i} height={110} round={radius.lg} />
    ))}
  </View>
);

function Events({ community: { id, role } }: { community: CommunityView }) {
  const router = useAppRouter();
  const events = useEvents({ communityId: id });
  if (events.isError) return <LoadError onRetry={() => events.refetch()} />;
  if (!events.data) return <Rows />;
  const mine = events.data;
  if (mine.length === 0) {
    return (
      <EmptyState
        {...t.noEvents}
        cta={
          role === 'founder'
            ? { label: t.createEvent, onPress: () => router.push(`/event/new?community=${id}`) }
            : undefined
        }
      />
    );
  }
  return (
    <View style={styles.list}>
      {mine.map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
      <LoadMore list={events} />
    </View>
  );
}

function Challenges({ community: { id, role } }: { community: CommunityView }) {
  const router = useAppRouter();
  const challenges = useChallenges(id);
  if (challenges.isError) return <LoadError onRetry={() => challenges.refetch()} />;
  if (!challenges.data) return <Rows />;
  if (challenges.data.length === 0) {
    return (
      <EmptyState
        {...t.noChallenges}
        cta={
          role === 'founder'
            ? {
                label: t.createChallenge,
                onPress: () => router.push(`/challenge/new?community=${id}`),
              }
            : undefined
        }
      />
    );
  }
  return (
    <View style={styles.list}>
      {sortChallenges(challenges.data).map((challenge) => (
        <ChallengeCard key={challenge.id} challenge={challenge} />
      ))}
    </View>
  );
}

function InternalRanking({ id }: { id: string }) {
  const me = useMe();
  const leaders = useLeaderboard(id);
  if (leaders.isError) return <LoadError onRetry={() => leaders.refetch()} />;
  if (!leaders.data || !me.data) return <Rows />;
  return (
    <View style={styles.list}>
      <View style={styles.note}>
        <Text variant="callout" color="muted" style={styles.flex}>
          {t.rankingNote}
        </Text>
        <HowButton />
      </View>
      <Leaders
        meId={me.data.id}
        rows={leaders.data.map(({ user, points }) => ({
          user,
          value: formatNumber(points),
          unit: t.points(points === 1),
        }))}
      />
    </View>
  );
}

function ModeratorButton({
  community,
  user,
  isModerator,
}: {
  community: CommunityView;
  user: User;
  isModerator: boolean;
}) {
  const { showToast } = useToast();
  const openMenu = useSafetyMenu();
  const { mutateAsync: setModerator } = useSetModerator();
  const m = t.moderator;
  return (
    <IconButton
      icon={Ellipsis}
      label={m.menu(user.name)}
      testID={`member-menu-${user.id}`}
      onPress={() =>
        openMenu({
          target: 'profile',
          id: user.id,
          rows: [
            {
              id: 'moderator',
              icon: isModerator ? ShieldMinus : ShieldPlus,
              title: isModerator ? m.remove : m.add,
              text: isModerator ? m.removeText : m.addText,
              onPress: () =>
                void setModerator({ id: community.id, person: user.id, on: !isModerator }).then(
                  () => showToast(m.done),
                  (error) => showToast(errorText(error), 'error'),
                ),
            },
          ],
        })
      }
    />
  );
}

function Members({ community }: { community: CommunityView }) {
  const isReal = useIsReal();
  const { people, founderId, moderatorIds, memberCount } = community;
  const roleOf = (id: string) =>
    id === founderId ? 'founder' : moderatorIds.includes(id) ? 'moderator' : 'member';
  const rank = { founder: 0, moderator: 1, member: 2 };
  const rest = memberCount - people.length;
  return (
    <View style={styles.list}>
      {[...people]
        .sort((a, b) => rank[roleOf(a.id)] - rank[roleOf(b.id)])
        .map((user) => {
          const role = roleOf(user.id);
          return (
            <Card key={user.id} style={styles.member}>
              <PersonLine user={user} text={user.headline} />
              {isReal && community.role === 'founder' && role !== 'founder' ? (
                <ModeratorButton
                  community={community}
                  user={user}
                  isModerator={role === 'moderator'}
                />
              ) : null}
              {role === 'member' ? null : (
                <Text variant="callout" color="blueText">
                  {t.roles[role]}
                </Text>
              )}
            </Card>
          );
        })}
      {rest > 0 ? (
        <Text variant="callout" color="muted" align="center">
          {t.moreMembers(membersText({ memberCount: rest }))}
        </Text>
      ) : null}
    </View>
  );
}

function About({ community }: { community: CommunityView }) {
  return (
    <View style={styles.about}>
      <Section title={t.description}>
        <Text>{community.description}</Text>
      </Section>
      <Section title={t.sports}>
        <Text>{community.sports.map((id) => sports[id].name).join(' · ')}</Text>
      </Section>
      <Bullets title={t.rules} items={community.rules} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  loading: { gap: space.lg },
  header: { gap: space.lg, marginBottom: space.lg },
  hero: {
    marginHorizontal: -layout.gutter,
    paddingHorizontal: layout.gutter,
    paddingBottom: space.xl,
    gap: space.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  tags: { flexDirection: 'row', gap: space.sm },
  identity: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  stats: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  join: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  actions: { flexDirection: 'row', justifyContent: 'space-between' },
  locked: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  edge: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  edgeContent: { paddingHorizontal: layout.gutter },
  list: { gap: space.md },
  note: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  member: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.md,
  },
  about: { gap: space.xxl },
});
