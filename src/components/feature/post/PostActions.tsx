import { Bookmark, MessageCircle, Send, Zap, type LucideIcon } from 'lucide-react-native';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { PressableScale, Text } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatNumber } from '@/lib/format';
import type { PostView } from '@/services';
import { fonts, layout, radius, space, useTheme } from '@/theme';
import { REACTIONS } from '@/types/models';

import { Sparks } from './Sparks';
import { usePostActions } from './use-post-actions';

const t = copy.post;
const PICKER_MS = 5000;

interface PostActionsProps {
  post: PostView;
  picking: boolean;
  onPickingChange: (picking: boolean) => void;
  /** Where the comment button leads. Defaults to the post. */
  onComment?: () => void;
}

/** Kudos, comments, share and save. Holding the kudos button offers the quick reactions. */
export function PostActions({ post, picking, onPickingChange, onComment }: PostActionsProps) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { giveKudos, removeKudos, toggleSaved, sharePost } = usePostActions(post);
  const pop = useSharedValue(1);
  const sparks = useSharedValue(0);
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.get() }] }));

  // Nobody chose: it goes away on its own, so it never follows the scroll for long.
  useEffect(() => {
    if (!picking) return;
    const timer = setTimeout(() => onPickingChange(false), PICKER_MS);
    return () => clearTimeout(timer);
  }, [onPickingChange, picking]);

  const give = (reaction?: (typeof REACTIONS)[number]) => {
    onPickingChange(false);
    pop.set(
      withSequence(
        withTiming(1.5, { duration: 110 }),
        withSpring(1, { damping: 7, stiffness: 240 }),
      ),
    );
    sparks.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 480 })));
    giveKudos(reaction);
  };

  return (
    <View>
      {picking ? (
        <Animated.View
          entering={FadeInDown.duration(160)}
          exiting={FadeOut.duration(120)}
          testID="reactions"
          style={[
            styles.reactions,
            {
              backgroundColor: colors.surface2,
              borderColor: colors.line,
              boxShadow: `0px 8px 24px ${colors.shadow}`,
            },
          ]}
        >
          {REACTIONS.map((emoji) => (
            <PressableScale
              key={emoji}
              onPress={() => give(emoji)}
              accessibilityLabel={t.react(emoji)}
              style={styles.reaction}
            >
              <Text style={styles.emoji}>{emoji}</Text>
            </PressableScale>
          ))}
        </Animated.View>
      ) : null}
      <View style={styles.row}>
        <PressableScale
          onPress={() => {
            if (post.hasKudos) {
              onPickingChange(false);
              removeKudos();
            } else {
              give();
            }
          }}
          onLongPress={() => onPickingChange(!picking)}
          delayLongPress={350}
          testID={`kudos-${post.id}`}
          accessibilityLabel={`${post.hasKudos ? t.removeKudos : t.kudos}, ${formatNumber(post.kudosCount)}`}
          accessibilityHint={t.kudosHint}
          accessibilityState={{ selected: post.hasKudos }}
          aria-pressed={post.hasKudos}
          style={styles.action}
        >
          <View>
            <Sparks progress={sparks} reach={26} />
            <Animated.View style={popStyle}>
              {post.reaction ? (
                <Text style={styles.chosen}>{post.reaction}</Text>
              ) : (
                <Zap
                  size={22}
                  strokeWidth={1.75}
                  color={post.hasKudos ? colors.blueText : colors.ink}
                  fill={post.hasKudos ? colors.blueText : 'none'}
                />
              )}
            </Animated.View>
          </View>
          <Text
            variant="headline"
            color={post.hasKudos ? 'blueText' : 'ink'}
            style={styles.count}
            testID={`kudos-count-${post.id}`}
          >
            {formatNumber(post.kudosCount)}
          </Text>
        </PressableScale>
        <Action
          icon={MessageCircle}
          label={`${t.comment}, ${formatNumber(post.commentCount)}`}
          count={post.commentCount}
          testID={`comment-${post.id}`}
          onPress={onComment ?? (() => router.push(`/post/${post.id}`))}
        />
        <Action icon={Send} label={t.share} testID={`share-${post.id}`} onPress={sharePost} />
        <View style={styles.spacer} />
        <Action
          icon={Bookmark}
          label={post.isSaved ? t.unsave : t.save}
          selected={post.isSaved}
          testID={`save-${post.id}`}
          onPress={toggleSaved}
        />
      </View>
    </View>
  );
}

interface ActionProps {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  testID: string;
  count?: number;
  selected?: boolean;
}

function Action({ icon: Icon, label, onPress, testID, count, selected }: ActionProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      accessibilityLabel={label}
      accessibilityState={selected === undefined ? undefined : { selected }}
      aria-pressed={selected}
      style={styles.action}
    >
      <Icon size={22} strokeWidth={1.75} color={colors.ink} fill={selected ? colors.ink : 'none'} />
      {count === undefined ? null : (
        <Text variant="headline" style={styles.count}>
          {formatNumber(count)}
        </Text>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  // Half of the 44 pt targets is air; pulling them out keeps the icons on the card's margin.
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: -10 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minWidth: layout.minTouch,
    height: layout.minTouch,
    paddingHorizontal: 10,
  },
  count: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  spacer: { flex: 1 },
  chosen: { fontSize: 20, lineHeight: 24 },
  reactions: {
    position: 'absolute',
    bottom: layout.minTouch,
    left: -6,
    zIndex: 2,
    flexDirection: 'row',
    padding: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  reaction: {
    width: layout.minTouch,
    height: layout.minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 26, lineHeight: 32 },
});
