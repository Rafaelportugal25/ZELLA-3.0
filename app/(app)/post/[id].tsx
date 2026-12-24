import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type ScrollViewInstance, type TextInputInstance } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { CommentInput, Comments } from '@/components/feature/post/Comments';
import { PostCard } from '@/components/feature/post/PostCard';
import { PostSkeleton } from '@/components/feature/post/PostSkeleton';
import { EmptyState, Screen, Text } from '@/components/ui';
import { usePost } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { isServiceError, type CommentView } from '@/services';
import { space } from '@/theme';

export default function PostScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { id } = useLocalSearchParams<{ id: string }>();
  const post = usePost(id);
  const scroller = useRef<ScrollViewInstance>(null);
  const input = useRef<TextInputInstance>(null);
  const [replyTo, setReplyTo] = useState<CommentView | null>(null);

  const reply = (comment: CommentView) => {
    setReplyTo(comment);
    input.current?.focus();
  };

  return (
    <Screen
      name="post"
      header={{ title: copy.post.title, onBack: goBack }}
      scrollRef={scroller}
      contentStyle={styles.page}
      footer={
        post.data ? (
          <CommentInput
            postId={id}
            inputRef={input}
            replyTo={replyTo}
            onReplyEnd={() => setReplyTo(null)}
            onSent={() => {
              // An answer appears under its comment; a new comment, at the end.
              if (!replyTo) setTimeout(() => scroller.current?.scrollToEnd(), 900);
            }}
          />
        ) : undefined
      }
    >
      {post.data ? (
        <>
          <PostCard
            full
            post={post.data}
            onComment={() => input.current?.focus()}
            onRemoved={goBack}
          />
          <View style={styles.comments}>
            <Text variant="headline" accessibilityRole="header">
              {copy.comments.title}
            </Text>
            <Comments postId={id} onReply={reply} />
          </View>
        </>
      ) : isServiceError(post.error, 'not_found') ? (
        <EmptyState
          {...copy.post.notFound}
          cta={{ label: copy.common.goHome, onPress: () => router.dismissTo('/home') }}
        />
      ) : post.isError ? (
        <LoadError onRetry={() => post.refetch()} />
      ) : (
        <PostSkeleton />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xxl },
  comments: { gap: space.xl },
});
