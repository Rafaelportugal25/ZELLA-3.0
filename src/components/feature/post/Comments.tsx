import { Ellipsis, Heart, Trash2, X } from 'lucide-react-native';
import { useState, type Ref } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import {
  Avatar,
  IconButton,
  PressableScale,
  SendField,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { useAddComment, useComments, useDeleteComment, useLikeComment } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { timeAgo } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import type { CommentView } from '@/services';
import { layout, radius, space, useTheme } from '@/theme';

import { LoadError } from '../LoadError';
import { LoadMore } from '../LoadMore';
import { useSafetyMenu } from '../safety/use-safety';

const t = copy.comments;

export function Comments({
  postId,
  onReply,
}: {
  postId: string;
  onReply: (comment: CommentView) => void;
}) {
  const comments = useComments(postId);
  if (comments.isError) return <LoadError onRetry={() => comments.refetch()} />;
  if (!comments.data) {
    return (
      <View style={styles.list}>
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} height={56} round={radius.md} />
        ))}
      </View>
    );
  }
  const roots = comments.data.filter((c) => !c.replyToId);
  if (roots.length === 0) {
    return (
      <Text color="muted" align="center" style={styles.empty}>
        {t.empty}
      </Text>
    );
  }
  return (
    <View style={styles.list}>
      {roots.map((comment) => (
        <View key={comment.id} style={styles.list}>
          <Comment comment={comment} onReply={() => onReply(comment)} />
          {comments.data
            .filter((c) => c.replyToId === comment.id)
            .map((reply) => (
              <View key={reply.id} style={styles.reply}>
                {/* Answering an answer keeps the conversation under the first comment. */}
                <Comment comment={reply} onReply={() => onReply({ ...reply, id: comment.id })} />
              </View>
            ))}
        </View>
      ))}
      <LoadMore list={comments} />
    </View>
  );
}

function Comment({ comment, onReply }: { comment: CommentView; onReply: () => void }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutate: like } = useLikeComment();
  const { author, isLiked, isMine, likes } = comment;
  const openMenu = useSafetyMenu();
  const { mutateAsync: remove } = useDeleteComment();
  const openOptions = () =>
    openMenu({
      target: 'comment',
      id: comment.id,
      person: author,
      isOthers: !isMine,
      rows: isMine
        ? [
            {
              id: 'remove',
              icon: Trash2,
              title: t.remove,
              text: t.removeText,
              onPress: () =>
                void remove(comment.id).then(
                  () => showToast(t.removed),
                  (error) => showToast(errorText(error), 'error'),
                ),
            },
          ]
        : [],
    });
  return (
    <View style={styles.comment} testID={`comment-row-${comment.id}`}>
      <PressableScale
        onPress={() => router.push(`/profile/${author.id}`)}
        accessibilityLabel={author.name}
        hitSlop={6}
      >
        <Avatar id={author.id} name={author.name} size="sm" />
      </PressableScale>
      <View style={styles.body}>
        <View style={styles.line}>
          <Text variant="headline" style={styles.name}>
            {author.name}
          </Text>
          <Text variant="callout" color="muted">
            {timeAgo(comment.createdAt)}
          </Text>
        </View>
        <Text>{comment.text}</Text>
        <View style={styles.under}>
          <PressableScale
            onPress={onReply}
            testID={`reply-${comment.id}`}
            hitSlop={{ top: 5, bottom: 5, right: 12 }}
            style={styles.replyButton}
          >
            <Text variant="callout" color="muted">
              {t.reply}
            </Text>
          </PressableScale>
          <PressableScale
            onPress={openOptions}
            accessibilityLabel={t.options(author.name)}
            testID={`options-${comment.id}`}
            hitSlop={{ top: 5, bottom: 5, left: 8, right: 8 }}
            style={styles.replyButton}
          >
            <Ellipsis size={18} color={colors.muted} strokeWidth={1.75} />
          </PressableScale>
        </View>
      </View>
      <PressableScale
        onPress={() =>
          like(
            { id: comment.id, on: !isLiked },
            { onError: (error: unknown) => showToast(errorText(error), 'error') },
          )
        }
        testID={`like-${comment.id}`}
        accessibilityLabel={`${isLiked ? t.unlike : t.like}, ${formatNumber(likes)}`}
        aria-pressed={isLiked}
        style={styles.like}
      >
        <Heart
          size={16}
          strokeWidth={1.75}
          color={isLiked ? colors.blueText : colors.muted}
          fill={isLiked ? colors.blueText : 'none'}
        />
        <Text variant="callout" color="muted">
          {formatNumber(likes)}
        </Text>
      </PressableScale>
    </View>
  );
}

interface CommentInputProps {
  postId: string;
  replyTo: CommentView | null;
  onReplyEnd: () => void;
  onSent: () => void;
  inputRef: Ref<TextInputInstance>;
}

/** Fixed at the bottom of the post. */
export function CommentInput({ postId, replyTo, onReplyEnd, onSent, inputRef }: CommentInputProps) {
  const { showToast } = useToast();
  const { mutate: add, isPending } = useAddComment();
  const [text, setText] = useState('');
  const ready = text.trim().length > 0 && !isPending;

  const send = () => {
    if (!ready) return;
    add(
      { postId, text, replyToId: replyTo?.id },
      {
        onSuccess: () => {
          setText('');
          onReplyEnd();
          onSent();
        },
        onError: (error: unknown) => showToast(errorText(error), 'error'),
      },
    );
  };

  return (
    <View style={styles.composer}>
      {replyTo ? (
        <View style={styles.replying} testID="replying">
          <Text variant="callout" color="muted" style={styles.flex}>
            {t.replyingTo(replyTo.author.name)}
          </Text>
          <IconButton icon={X} label={t.cancelReply} onPress={onReplyEnd} />
        </View>
      ) : null}
      <SendField
        value={text}
        onChangeText={setText}
        onSend={send}
        ready={ready}
        placeholder={t.placeholder}
        sendLabel={t.send}
        testID="comment"
        inputRef={inputRef}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: space.lg },
  empty: { paddingVertical: space.xxl },
  reply: { paddingLeft: 32 + space.md },
  comment: { flexDirection: 'row', gap: space.md },
  body: { flex: 1, gap: 2 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: space.sm },
  name: { fontSize: 14, lineHeight: 20 },
  under: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  replyButton: { alignSelf: 'flex-start', paddingVertical: space.sm },
  like: {
    width: layout.minTouch,
    height: layout.minTouch,
    marginRight: -space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  composer: { gap: space.sm },
  replying: { flexDirection: 'row', alignItems: 'center' },
});
