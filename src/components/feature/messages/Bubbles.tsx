import { Ellipsis, Trash2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { Avatar, PressableScale, Text, useToast } from '@/components/ui';
import { useDeleteMessage, useReactToMessage } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { formatTime, relativeDay } from '@/lib/dates';
import type { MessageView } from '@/services';
import { layout, radius, space, useTheme } from '@/theme';
import { REACTIONS, type User } from '@/types/models';

import { useSafetyMenu } from '../safety/use-safety';
import { SharedCard } from './SharedCard';

const t = copy.messages;

interface MessagesProps {
  messages: MessageView[];
  isGroup: boolean;
  typing: User | undefined;
}

const sameDay = (a: MessageView, b: MessageView) =>
  new Date(a.createdAt).toDateString() === new Date(b.createdAt).toDateString();

export function Messages({ messages, isGroup, typing }: MessagesProps) {
  const [reacting, setReacting] = useState<string | null>(null);
  const lastMine = messages.findLastIndex((m) => m.isMine);
  return (
    <>
      {messages.map((message, i) => {
        const before = messages[i - 1];
        const after = messages[i + 1];
        const isNewDay = !before || !sameDay(before, message);
        const isFirst = isNewDay || before.authorId !== message.authorId;
        const isLast = !after || after.authorId !== message.authorId || !sameDay(message, after);
        return (
          <View key={message.id} style={isFirst ? styles.group : styles.near}>
            {isNewDay ? (
              <Text variant="callout" color="muted" align="center" style={styles.day}>
                {relativeDay(message.createdAt)}
              </Text>
            ) : null}
            <Bubble
              message={message}
              showAuthor={isGroup && !message.isMine}
              isFirst={isFirst}
              isLast={isLast}
              // Only the last of mine tells whether it was seen, and only while nobody answered.
              status={
                i === lastMine && i === messages.length - 1
                  ? message.isSeen || typing
                    ? t.seen
                    : t.sent
                  : undefined
              }
              isReacting={reacting === message.id}
              onReacting={(on) => setReacting(on ? message.id : null)}
            />
          </View>
        );
      })}
      {typing ? <Typing user={typing} isGroup={isGroup} /> : null}
    </>
  );
}

interface BubbleProps {
  message: MessageView;
  showAuthor: boolean;
  isFirst: boolean;
  isLast: boolean;
  status?: string;
  isReacting: boolean;
  onReacting: (on: boolean) => void;
}

function Bubble({
  message,
  showAuthor,
  isFirst,
  isLast,
  status,
  isReacting,
  onReacting,
}: BubbleProps) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutateAsync: react } = useReactToMessage();
  const { id, threadId, isMine, text, author, reaction } = message;
  const openMenu = useSafetyMenu();
  const { mutateAsync: remove } = useDeleteMessage();
  const openOptions = () => {
    onReacting(false);
    openMenu({
      target: 'message',
      id,
      person: author,
      isOthers: !isMine,
      rows: isMine
        ? [
            {
              id: 'remove',
              icon: Trash2,
              title: t.removeMessage,
              text: t.removeMessageText,
              onPress: () =>
                void remove(id).then(
                  () => showToast(t.removed),
                  (error) => showToast(errorText(error), 'error'),
                ),
            },
          ]
        : [],
    });
  };

  const choose = (emoji: (typeof REACTIONS)[number]) => {
    onReacting(false);
    react({ threadId, id, reaction: emoji === reaction ? undefined : emoji }).catch(
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  };
  const spoken = [
    isMine ? t.you : author.name,
    text,
    formatTime(message.createdAt),
    reaction ? t.reacted(reaction) : null,
  ];
  return (
    <View style={[styles.line, isMine ? styles.mine : null]} testID={`message-${id}`}>
      {showAuthor ? (
        <View style={styles.avatar}>
          {isLast ? <Avatar id={author.id} name={author.name} size="sm" /> : null}
        </View>
      ) : null}
      <View style={[styles.column, isMine ? styles.columnMine : null]}>
        {showAuthor && isFirst ? (
          <Text variant="callout" color="muted">
            {author.name}
          </Text>
        ) : null}
        {isReacting ? (
          <Animated.View
            entering={FadeInDown.duration(160)}
            testID="message-reactions"
            style={[
              styles.reactions,
              { backgroundColor: colors.surface2, borderColor: colors.line },
            ]}
          >
            {REACTIONS.map((emoji) => (
              <PressableScale
                key={emoji}
                onPress={() => choose(emoji)}
                accessibilityLabel={emoji === reaction ? t.unreact : t.react(emoji)}
                aria-pressed={emoji === reaction}
                style={[
                  styles.emojiButton,
                  emoji === reaction ? { backgroundColor: colors.track } : null,
                ]}
              >
                <Text style={styles.emoji}>{emoji}</Text>
              </PressableScale>
            ))}
            <PressableScale
              onPress={openOptions}
              accessibilityLabel={copy.post.menu.title}
              testID="message-options"
              style={styles.emojiButton}
            >
              <Ellipsis size={20} color={colors.ink} strokeWidth={1.75} />
            </PressableScale>
          </Animated.View>
        ) : null}
        <SharedCard message={message} onHold={() => onReacting(!isReacting)} />
        {text ? (
          <PressableScale
            onPress={() => onReacting(!isReacting)}
            onLongPress={() => onReacting(true)}
            accessibilityLabel={spoken.filter(Boolean).join('. ')}
            accessibilityHint={t.reactHint}
            testID={`bubble-${id}`}
            style={[
              styles.bubble,
              isMine
                ? { backgroundColor: colors.blue, borderColor: colors.blue }
                : { backgroundColor: colors.surface, borderColor: colors.line },
              isLast ? (isMine ? styles.tailMine : styles.tail) : null,
            ]}
          >
            <Text color={isMine ? 'onBlue' : 'ink'}>{text}</Text>
          </PressableScale>
        ) : null}
        {reaction ? (
          <Animated.View
            entering={FadeIn.duration(160)}
            testID="reaction"
            style={[
              styles.reaction,
              { backgroundColor: colors.surface2, borderColor: colors.line },
            ]}
          >
            <Text style={styles.small}>{reaction}</Text>
          </Animated.View>
        ) : null}
        {isLast ? (
          <Text variant="callout" color="muted" testID={status ? 'message-status' : undefined}>
            {[formatTime(message.createdAt), status].filter(Boolean).join(' · ')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function Typing({ user, isGroup }: { user: User; isGroup: boolean }) {
  const { colors } = useTheme();
  return (
    <Animated.View
      entering={FadeInDown.duration(160)}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={t.typingName(user.name)}
      testID="typing"
      style={[styles.line, styles.group]}
    >
      {isGroup ? (
        <View style={styles.avatar}>
          <Avatar id={user.id} name={user.name} size="sm" />
        </View>
      ) : null}
      <View
        style={[
          styles.bubble,
          styles.tail,
          styles.dots,
          { backgroundColor: colors.surface, borderColor: colors.line },
        ]}
      >
        <TypingDots />
      </View>
    </Animated.View>
  );
}

/** Three dots that jump in turn. */
export const TypingDots = () => (
  <View style={styles.jumping}>
    {[0, 1, 2].map((i) => (
      <Dot key={i} delay={i * 140} />
    ))}
  </View>
);

function Dot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const lift = useSharedValue(0);
  useEffect(() => {
    if (reduced) return;
    lift.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(withTiming(1, { duration: 280 }), withTiming(0, { duration: 420 })),
          -1,
        ),
      ),
    );
  }, [delay, lift, reduced]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.45 + lift.get() * 0.55,
    transform: [{ translateY: -4 * lift.get() }],
  }));
  return <Animated.View style={[styles.dot, { backgroundColor: colors.muted }, style]} />;
}

const styles = StyleSheet.create({
  group: { marginTop: space.lg },
  near: { marginTop: space.xs },
  day: { marginBottom: space.lg },
  line: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  mine: { justifyContent: 'flex-end' },
  avatar: { width: 32 },
  column: { maxWidth: '80%', alignItems: 'flex-start', gap: space.xs },
  columnMine: { alignItems: 'flex-end' },
  bubble: {
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  tail: { borderBottomLeftRadius: 6 },
  tailMine: { borderBottomRightRadius: 6 },
  reactions: {
    flexDirection: 'row',
    padding: space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  emojiButton: {
    width: layout.minTouch,
    height: layout.minTouch,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: { fontSize: 24, lineHeight: 32 },
  reaction: {
    marginTop: -space.md,
    marginHorizontal: space.sm,
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  small: { fontSize: 14, lineHeight: 22 },
  dots: { height: 44, justifyContent: 'center' },
  jumping: { flexDirection: 'row', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
