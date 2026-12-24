import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, EmptyState, Skeleton, Text } from '@/components/ui';
import { useUserPosts } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { radius, space } from '@/theme';

import { LoadError } from '../LoadError';
import { PostTile } from './PostTile';

const t = copy.profile;
const COLUMNS = 3;
const FIRST = 9;

/** Three columns of posts, the newest first. */
export function PostGrid({ userId }: { userId: string }) {
  const posts = useUserPosts(userId);
  const [showsAll, setShowsAll] = useState(false);
  if (posts.isError) return <LoadError onRetry={() => posts.refetch()} />;
  if (!posts.data) return <Skeleton height={232} round={radius.md} />;
  if (posts.data.length === 0) return <EmptyState {...t.noPosts} />;
  const shown = showsAll ? posts.data : posts.data.slice(0, FIRST);
  const rows = Array.from({ length: Math.ceil(shown.length / COLUMNS) }, (_, row) =>
    shown.slice(row * COLUMNS, (row + 1) * COLUMNS),
  );
  return (
    <View style={styles.root} testID="post-grid">
      <Text variant="headline" accessibilityRole="header">
        {t.posts}
      </Text>
      <View style={styles.grid}>
        {rows.map((row) => (
          <View key={row[0].id} style={styles.row}>
            {row.map((post) => (
              <PostTile key={post.id} post={post} />
            ))}
            {Array.from({ length: COLUMNS - row.length }, (_, i) => (
              <View key={i} style={styles.empty} />
            ))}
          </View>
        ))}
      </View>
      {posts.data.length > FIRST ? (
        <Button
          size="sm"
          variant="secondary"
          label={showsAll ? t.fewerPosts : t.allPosts(posts.data.length)}
          testID="posts-all"
          onPress={() => setShowsAll(!showsAll)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.md },
  grid: { gap: space.xs },
  row: { flexDirection: 'row', gap: space.xs },
  empty: { flex: 1 },
});
