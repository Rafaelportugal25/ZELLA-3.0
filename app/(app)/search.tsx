import { useFocusEffect } from 'expo-router';
import { History, Search, X } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CommunityLine, kindText } from '@/components/feature/community/CommunityCards';
import { EventRow } from '@/components/feature/event/EventCards';
import { LoadError } from '@/components/feature/LoadError';
import { PersonLine } from '@/components/feature/people/PersonCard';
import { postHeadline } from '@/components/feature/post/use-post-actions';
import {
  Avatar,
  Button,
  Chip,
  EmptyState,
  IconButton,
  PressableScale,
  Screen,
  SegmentedControl,
  Skeleton,
  Text,
  TextField,
} from '@/components/ui';
import { useForgetSearch, useRecentSearches, useRememberSearch, useSearch } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useDebounced } from '@/hooks/use-debounced';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import type { PostView } from '@/services';
import { layout, space, useTheme } from '@/theme';

const t = copy.search;
type Tab = keyof typeof t.tabs;
const TABS: Tab[] = ['people', 'communities', 'events', 'posts'];
const WAIT_MS = 250;

export default function SearchScreen() {
  const goBack = useGoBack();
  const [text, setText] = useState('');
  /** Null until the person picks one: opens the first with something. */
  const [picked, setPicked] = useState<Tab | null>(null);
  const typed = text.trim();
  const term = useDebounced(typed, WAIT_MS);
  const results = useSearch(term);
  const found = results.data;
  const hasResults = found !== undefined && TABS.some((id) => found[id].length > 0);
  const { mutate: remember } = useRememberSearch();
  useRememberOnLeave(typed && hasResults ? term : '', remember);

  // The first tab with something, when the current one is empty.
  const other = found && TABS.find((id) => found[id].length > 0);
  const tab = picked ?? other ?? 'people';
  const isWaiting = !found || !term || (results.isPlaceholderData && found[tab].length === 0);

  return (
    <Screen name="search" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <TextField
        hideLabel
        autoFocus
        icon={Search}
        label={t.field}
        placeholder={t.placeholder}
        value={text}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        maxLength={60}
        testID="search-field"
        onChangeText={setText}
        onClear={() => setText('')}
        onSubmitEditing={() => (typed ? remember(typed) : undefined)}
      />
      {!typed ? (
        <Start onPick={setText} />
      ) : (
        <>
          <SegmentedControl
            isFitted
            options={TABS.map((value) => ({ value, label: t.tabs[value] }))}
            value={tab}
            onChange={setPicked}
            accessibilityLabel={t.tabsLabel}
          />
          {results.isError ? (
            <LoadError onRetry={() => results.refetch()} />
          ) : isWaiting ? (
            [1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={56} />)
          ) : found[tab].length > 0 ? (
            <View style={styles.list} testID={`results-${tab}`}>
              <Text variant="callout" color="muted" accessibilityLiveRegion="polite">
                {t.count(found[tab].length)}
              </Text>
              {tab === 'people'
                ? found.people.map((user) => (
                    <PersonLine key={user.id} user={user} text={user.headline} />
                  ))
                : tab === 'communities'
                  ? found.communities.map((community) => (
                      <CommunityLine
                        key={community.id}
                        community={community}
                        text={kindText(community)}
                      />
                    ))
                  : tab === 'events'
                    ? found.events.map((event) => <EventRow key={event.id} event={event} />)
                    : found.posts.map((post) => <PostLine key={post.id} post={post} />)}
            </View>
          ) : (
            <EmptyState
              title={t.none(term)}
              text={other ? t.elsewhere : t.noneText}
              cta={
                other
                  ? {
                      label: t.see(t.tabs[other], found[other].length),
                      onPress: () => setPicked(other),
                      testID: 'search-other',
                    }
                  : { label: t.clear, onPress: () => setText(''), testID: 'search-clear' }
              }
            />
          )}
        </>
      )}
    </Screen>
  );
}

/** Keeps what was searched when a result opens or the person leaves. */
function useRememberOnLeave(term: string, remember: (term: string) => void) {
  const latest = useRef(term);
  useEffect(() => {
    latest.current = term;
  }, [term]);
  useFocusEffect(
    useCallback(
      () => () => {
        if (latest.current) remember(latest.current);
      },
      [remember],
    ),
  );
}

/** Before typing: what was searched before, and ideas. */
function Start({ onPick }: { onPick: (text: string) => void }) {
  const { colors } = useTheme();
  const history = useRecentSearches();
  const recent = history.data ?? [];
  const { mutate: forget } = useForgetSearch();
  // Waits, so the ideas do not jump down when the history arrives.
  if (history.isPending) return <Skeleton height={160} />;
  return (
    <>
      {recent.length > 0 ? (
        <View testID="recent-searches">
          <View style={styles.header}>
            <Text variant="headline" accessibilityRole="header" style={styles.flex}>
              {t.recent}
            </Text>
            <Button
              size="sm"
              variant="ghost"
              label={t.forgetAll}
              testID="forget-all"
              onPress={() => forget(undefined)}
            />
          </View>
          {recent.map((query) => (
            <View key={query} style={styles.header}>
              <PressableScale
                onPress={() => onPick(query)}
                accessibilityLabel={t.again(query)}
                testID={`recent-${query}`}
                style={[styles.header, styles.recent]}
              >
                <History size={18} color={colors.muted} strokeWidth={1.75} />
                <Text numberOfLines={1} style={styles.flex}>
                  {query}
                </Text>
              </PressableScale>
              <IconButton icon={X} label={t.forget(query)} onPress={() => forget(query)} />
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.ideas}>
        <Text variant="headline" accessibilityRole="header">
          {t.ideas}
        </Text>
        <View style={styles.chips}>
          {t.suggestions.map((idea) => (
            <Chip key={idea} label={idea} testID={`idea-${idea}`} onPress={() => onPick(idea)} />
          ))}
        </View>
      </View>
    </>
  );
}

function PostLine({ post }: { post: PostView }) {
  const router = useAppRouter();
  const title = postHeadline(post);
  const byline = `${post.author.name} · ${timeAgo(post.createdAt)}`;
  return (
    <PressableScale
      onPress={() => router.push(`/post/${post.id}`)}
      accessibilityLabel={`${title}. ${byline}`}
      testID={`found-${post.id}`}
      style={styles.post}
    >
      <Avatar id={post.author.id} name={post.author.name} />
      <View style={styles.flex}>
        <Text variant="headline" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {byline}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.lg },
  list: { gap: space.md },
  header: { flexDirection: 'row', alignItems: 'center' },
  recent: { flex: 1, gap: space.md, minHeight: layout.minTouch },
  ideas: { gap: space.md, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  post: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch,
  },
});
