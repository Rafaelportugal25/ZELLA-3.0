import { LoadError } from '@/components/feature/LoadError';
import { PostCard } from '@/components/feature/post/PostCard';
import { PostSkeleton } from '@/components/feature/post/PostSkeleton';
import { EmptyState, ListScreen } from '@/components/ui';
import { useSavedPosts } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';

const t = copy.saved;

/** What the person kept from the feed. Nobody else sees it. */
export default function SavedScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/settings');
  const posts = useSavedPosts();
  return (
    <ListScreen
      name="saved"
      header={{ title: t.title, onBack: goBack }}
      data={posts.data ?? []}
      keyExtractor={(post) => post.id}
      renderItem={({ item }) => <PostCard post={item} />}
      ListEmptyComponent={
        posts.data ? (
          <EmptyState
            title={t.empty.title}
            text={t.empty.text}
            cta={{ label: t.empty.cta, onPress: () => router.dismissTo('/home') }}
          />
        ) : posts.isError ? (
          <LoadError onRetry={() => posts.refetch()} />
        ) : (
          <PostSkeleton />
        )
      }
    />
  );
}
