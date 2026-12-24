import { useLocalSearchParams } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ChallengeCard } from '@/components/feature/challenge/ChallengeCards';
import { CommunityCard, CoverCard } from '@/components/feature/community/CommunityCards';
import { CityRanking, HowButton } from '@/components/feature/community/Ranking';
import { EventRow } from '@/components/feature/event/EventCards';
import { LoadError } from '@/components/feature/LoadError';
import {
  ChipGroup,
  EmptyState,
  IconButton,
  Screen,
  SegmentedControl,
  Skeleton,
  Text,
  useFrameSize,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { useChallenges, useCommunities, useEvents, useMe } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { sortByFit, sortChallenges, sportsIn } from '@/lib/communities';
import { copy } from '@/lib/copy';
import type { CommunityView } from '@/services';
import { layout, radius, space } from '@/theme';
import type { CityId, SportId, User } from '@/types/models';

const t = copy.communities;
type Tab = keyof typeof t.tabs;
const TABS: Tab[] = ['mine', 'discover', 'ranking'];
const cityOptions = (['rj', 'sp'] satisfies CityId[]).map((value) => ({
  value,
  label: cities[value].short,
}));
const EVENTS = 3;

export default function CommunitiesScreen() {
  const router = useAppRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.find((id) => id === params.tab) ?? 'mine');
  const [picked, setPicked] = useState<CityId | null>(null);
  const me = useMe();
  const city = picked ?? me.data?.city;

  return (
    <Screen
      name="communities"
      withTabBar
      header={{
        title: t.title,
        actions: (
          <IconButton
            icon={Plus}
            label={t.create}
            testID="new-community"
            onPress={() => router.push('/community/new')}
          />
        ),
      }}
      contentStyle={styles.page}
    >
      <SegmentedControl
        options={TABS.map((value) => ({ value, label: t.tabs[value] }))}
        value={tab}
        onChange={setTab}
        accessibilityLabel={t.tabsLabel}
      />
      {tab !== 'mine' && city ? (
        <View style={styles.top}>
          <View style={styles.city}>
            <SegmentedControl
              options={cityOptions}
              value={city}
              onChange={setPicked}
              accessibilityLabel={t.city}
            />
          </View>
          {tab === 'ranking' ? <HowButton /> : null}
        </View>
      ) : null}
      {me.data && city ? (
        tab === 'mine' ? (
          <Mine onDiscover={() => setTab('discover')} />
        ) : tab === 'discover' ? (
          <Discover key={city} city={city} me={me.data} />
        ) : (
          <CityRanking key={city} city={city} />
        )
      ) : me.isError ? (
        <LoadError onRetry={() => me.refetch()} />
      ) : (
        <Loading />
      )}
    </Screen>
  );
}

const Loading = () => (
  <>
    <Skeleton height={220} round={radius.xl} />
    <Skeleton height={130} round={radius.lg} />
    <Skeleton height={130} round={radius.lg} />
  </>
);

function Mine({ onDiscover }: { onDiscover: () => void }) {
  const { width } = useFrameSize();
  const mine = useCommunities({ mine: true });
  const challenges = useChallenges();
  const events = useEvents();
  if (!mine.data) {
    return mine.isError ? <LoadError onRetry={() => mine.refetch()} /> : <Loading />;
  }
  if (mine.data.length === 0) {
    const { title, text, cta } = t.empty;
    return <EmptyState title={title} text={text} cta={{ label: cta, onPress: onDiscover }} />;
  }
  const ids = new Set(mine.data.map(({ id }) => id));
  const side = width * 0.8;
  const running =
    challenges.data &&
    sortChallenges(challenges.data).filter((c) => ids.has(c.communityId) && !c.isOver);
  const next = events.data?.filter((e) => ids.has(e.communityId)).slice(0, EVENTS);
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={side + space.md}
        style={styles.edge}
        contentContainerStyle={styles.carousel}
      >
        {[...mine.data]
          .sort((a, b) => Number(b.role === 'founder') - Number(a.role === 'founder'))
          .map((community) => (
            <CoverCard key={community.id} community={community} width={side} />
          ))}
      </ScrollView>
      <Part title={t.challenges} query={challenges} isEmpty={running?.length === 0}>
        {running?.map((challenge) => (
          <ChallengeCard key={challenge.id} challenge={challenge} />
        ))}
      </Part>
      <Part title={t.events} query={events} isEmpty={next?.length === 0}>
        {next?.map((event) => (
          <EventRow key={event.id} event={event} />
        ))}
      </Part>
    </>
  );
}

interface PartProps {
  title: string;
  query: { data?: unknown; isError: boolean; refetch: () => unknown };
  isEmpty: boolean;
  children: ReactNode;
}

/** Titled list with its own loading and error. It only goes away when there is nothing in it. */
function Part({ title, query, isEmpty, children }: PartProps) {
  if (isEmpty) return null;
  return (
    <View style={styles.section}>
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {query.data ? (
        children
      ) : query.isError ? (
        <LoadError onRetry={() => query.refetch()} />
      ) : (
        <Skeleton height={130} round={radius.lg} />
      )}
    </View>
  );
}

function Discover({ city, me }: { city: CityId; me: User }) {
  const communities = useCommunities({ city });
  if (communities.data) return <Found communities={communities.data} me={me} />;
  return communities.isError ? (
    <LoadError onRetry={() => communities.refetch()} />
  ) : (
    <>
      <Skeleton height={46} round={radius.pill} />
      <Skeleton height={150} round={radius.lg} />
      <Skeleton height={150} round={radius.lg} />
      <Skeleton height={150} round={radius.lg} />
    </>
  );
}

function Found({ communities, me }: { communities: CommunityView[]; me: User }) {
  const router = useAppRouter();
  const [sport, setSport] = useState<SportId | 'all'>('all');
  // Joining changes the number of members; the order stays as it was when the list opened.
  const [order] = useState(() => sortByFit(communities, me).map(({ id }) => id));
  const shown = [...communities]
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    .filter((c) => sport === 'all' || c.sports.includes(sport));
  return (
    <>
      <ChipGroup<SportId | 'all'>
        options={[
          { value: 'all', label: t.allSports },
          ...sportsIn(communities, me).map((id) => ({
            value: id,
            label: sports[id].name,
            icon: sports[id].icon,
          })),
        ]}
        value={[sport]}
        onToggle={setSport}
        accessibilityLabel={t.sport}
        style={styles.edge}
        contentStyle={styles.edgeContent}
      />
      {shown.length === 0 ? (
        <EmptyState
          {...t.none}
          cta={{ label: t.create, onPress: () => router.push('/community/new') }}
        />
      ) : (
        shown.map((community) => <CommunityCard key={community.id} community={community} />)
      )}
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  city: { width: 136 },
  section: { gap: space.md, marginTop: space.sm },
  edge: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  edgeContent: { paddingHorizontal: layout.gutter },
  carousel: { paddingHorizontal: layout.gutter, gap: space.md },
});
