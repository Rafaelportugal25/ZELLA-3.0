import { Plus } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, PressableScale, Skeleton, Text } from '@/components/ui';
import { useMe, useStories } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { layout, radius, space, useTheme } from '@/theme';

const t = copy.stories;

/** Stories of the network. After a failure only yours shows, until something is tried again. */
export function StoryRow() {
  const router = useAppRouter();
  const { colors } = useTheme();
  const me = useMe().data;
  const stories = useStories();
  const mine = stories.data?.find((story) => story.isMine);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.scroll}
      contentContainerStyle={styles.row}
    >
      <PressableScale
        onPress={() => router.push(mine ? `/story/${mine.userId}` : '/story/new')}
        accessibilityLabel={mine ? t.openYours : t.add}
        testID="story-mine"
        style={styles.item}
      >
        {mine ? (
          <Avatar
            id={mine.userId}
            name={mine.author.name}
            size="story"
            ring={mine.seen ? 'seen' : 'new'}
          />
        ) : (
          <View style={styles.mine}>
            <Avatar id={me?.id ?? 'me'} name={me?.name ?? 'Z'} size="story" />
            <View
              style={[styles.plus, { backgroundColor: colors.brandFill, borderColor: colors.bg }]}
            >
              <Plus size={14} color={colors.onFill} strokeWidth={3} />
            </View>
          </View>
        )}
        <Name text={t.yours} seen={!mine || mine.seen} />
      </PressableScale>
      {stories.data
        ? stories.data
            .filter((story) => !story.isMine)
            .map(({ userId, seen, author }) => (
              <PressableScale
                key={userId}
                onPress={() => router.push(`/story/${userId}`)}
                accessibilityLabel={t.open(author.name)}
                testID={`story-${userId}`}
                style={styles.item}
              >
                <Avatar id={userId} name={author.name} size="story" ring={seen ? 'seen' : 'new'} />
                <Name text={author.name.split(' ')[0]} seen={seen} />
              </PressableScale>
            ))
        : (stories.isError ? [] : [1, 2, 3, 4]).map((i) => (
            <View key={i} style={styles.item}>
              <Skeleton width={70} height={70} round={radius.pill} style={styles.round} />
            </View>
          ))}
    </ScrollView>
  );
}

const Name = ({ text, seen }: { text: string; seen: boolean }) => (
  <Text variant="caption" color={seen ? 'muted' : 'ink'} align="center" numberOfLines={1}>
    {text}
  </Text>
);

const styles = StyleSheet.create({
  // Runs edge to edge, past the margins of the screen.
  scroll: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  row: { paddingHorizontal: layout.gutter, gap: space.md },
  item: { width: 72, alignItems: 'center', gap: 6 },
  mine: { padding: 5 },
  plus: {
    position: 'absolute',
    right: 0,
    bottom: 2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: { borderRadius: radius.pill },
});
