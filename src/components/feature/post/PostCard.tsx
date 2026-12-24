import { Ellipsis } from 'lucide-react-native';
import { memo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, Card, Logo, PressableScale, ProBadge, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import type { PostView } from '@/services';
import { layout, space, useTheme } from '@/theme';

import { PostActions } from './PostActions';
import { PostBody } from './PostBody';
import { usePostMenu } from './PostMenu';
import { usePostActions } from './use-post-actions';

const t = copy.post;

interface PostCardProps {
  post: PostView;
  /** On the post's own screen the text is complete. */
  full?: boolean;
  onComment?: () => void;
  onRemoved?: () => void;
}

export const PostCard = memo(function PostCard({
  post,
  full = false,
  onComment,
  onRemoved,
}: PostCardProps) {
  const [picking, setPicking] = useState(false);
  const { giveKudos } = usePostActions(post);
  return (
    <Card testID={`post-${post.id}`} style={styles.card}>
      <PostHeader post={post} onRemoved={onRemoved} />
      {/* A photo comes before its caption; for the rest, what the person wrote comes first. */}
      {post.type !== 'photo' || post.images.length === 0 ? (
        <Caption post={post} full={full} />
      ) : null}
      <PostBody
        post={post}
        full={full}
        onKudos={() => giveKudos(post.reaction)}
        onHold={() => setPicking(true)}
      />
      {post.type === 'photo' && post.images.length > 0 ? <Caption post={post} full={full} /> : null}
      <PostActions
        post={post}
        picking={picking}
        onPickingChange={setPicking}
        onComment={onComment}
      />
    </Card>
  );
});

/** "Hyrox · Ipanema · há 2 h" */
function detailOf(post: PostView): string {
  const when = timeAgo(post.createdAt);
  if (post.type === 'news') return `${post.news?.source} · ${when}`;
  const sport =
    post.activity?.sport ?? ('sport' in post ? post.sport : (post.event?.sport ?? null));
  const place = post.activity?.neighborhood ?? post.event?.neighborhood;
  return [sport && sports[sport].name, place, when].filter(Boolean).join(' · ');
}

function PostHeader({ post, onRemoved }: { post: PostView; onRemoved?: () => void }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const openMenu = usePostMenu(post, onRemoved);
  const isNews = post.type === 'news';
  const who = (
    <>
      {isNews ? (
        <Logo size={36} />
      ) : (
        <Avatar id={post.authorId} name={post.author.name} size="post" />
      )}
      <View style={styles.who}>
        <View style={styles.name}>
          <Text variant="headline" numberOfLines={1} style={styles.shrink}>
            {isNews ? copy.home.tabs.pulse : post.author.name}
          </Text>
          {!isNews && post.author.isPro ? <ProBadge /> : null}
        </View>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {detailOf(post)}
        </Text>
      </View>
    </>
  );
  // A person has no reason to hide or report what they posted.
  const isMine = post.isMine;
  return (
    <View style={styles.header}>
      {isNews ? (
        <View style={styles.author}>{who}</View>
      ) : (
        <PressableScale
          onPress={() => router.push(`/profile/${post.authorId}`)}
          accessibilityLabel={`${post.author.name}, ${detailOf(post)}`}
          testID={`author-${post.id}`}
          style={styles.author}
        >
          {who}
        </PressableScale>
      )}
      {isMine ? null : (
        <PressableScale
          onPress={openMenu}
          accessibilityLabel={t.more}
          testID={`more-${post.id}`}
          style={styles.more}
        >
          <Ellipsis size={20} color={colors.muted} strokeWidth={1.75} />
        </PressableScale>
      )}
    </View>
  );
}

/** Longer texts are cut in the feed. */
const LONG_TEXT = 140;

function Caption({ post, full }: { post: PostView; full: boolean }) {
  const [expanded, setExpanded] = useState(false);
  if (!post.text) return null;
  const isStatement = post.type === 'photo' && post.images.length === 0;
  const cut = !full && !expanded && post.text.length > LONG_TEXT;
  return (
    <View>
      <Text
        variant={isStatement ? 'headline' : 'body'}
        numberOfLines={cut ? 3 : undefined}
        style={isStatement ? styles.statement : null}
      >
        {post.text}
      </Text>
      {cut ? (
        <Text
          color="muted"
          accessibilityRole="button"
          onPress={() => setExpanded(true)}
          style={styles.seeMore}
        >
          {t.seeMore}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  name: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  shrink: { flexShrink: 1 },
  card: { gap: space.md, paddingBottom: space.sm },
  header: { flexDirection: 'row', alignItems: 'center' },
  author: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  who: { flex: 1, gap: 1 },
  more: {
    width: layout.minTouch,
    height: layout.minTouch,
    marginRight: -space.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statement: { fontSize: 19, lineHeight: 27 },
  seeMore: { paddingVertical: space.xs },
});
