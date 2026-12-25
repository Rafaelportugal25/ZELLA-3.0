import { ArrowUp, Trash2, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Avatar, Button, IconButton, PressableScale, Text, useToast } from '@/components/ui';
import { useMarkStorySeen, useRemoveStory, useReplyToStory } from '@/hooks/queries';
import { useScreenReader } from '@/hooks/use-screen-reader';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { timeAgo } from '@/lib/dates';
import type { StoryView } from '@/services';
import { layout, motion, radius, space, typography, useTheme } from '@/theme';

import { useConfirm } from '../create/use-leave-guard';
import { storyText } from './story-text';
import { SafetyButton } from '../safety/SafetyButton';
import { StoryBackdrop } from './StoryBackdrop';

const t = copy.stories;
const FRAME_MS = 5000;

interface StoryViewerProps {
  stories: StoryView[];
  firstUserId: string;
  onClose: () => void;
}

/**
 * Tap the sides to move, hold to pause, swipe sideways to change person, swipe down to close.
 */
export function StoryViewer({ stories, firstUserId, onClose }: StoryViewerProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [person, setPerson] = useState(() => stories.findIndex((s) => s.userId === firstUserId));
  const [frame, setFrame] = useState(0);
  const [held, setHeld] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [typing, setTyping] = useState(false);
  const [asking, setAsking] = useState(false);
  /** Starts the same frame again. */
  const [replays, setReplays] = useState(0);
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: remove } = useRemoveStory();
  const { mutate: markSeen } = useMarkStorySeen();
  const progress = useSharedValue(0);
  const dragY = useSharedValue(0);
  /** A swipe also ends in a press on the web; it must not count as a tap. */
  const swiped = useRef(false);

  const story = stories[person];
  const { frames, author, userId } = story;
  const current = frames[frame];
  // Nobody should lose a frame while it is being read aloud: there, only taps move it.
  const isRead = useScreenReader();
  const paused = isRead || held || dragging || typing || asking;

  const askToRemove = () => {
    setAsking(true);
    confirm({
      title: t.removeTitle,
      text: t.removeText,
      action: t.remove,
      cancel: t.keep,
      onClosed: () => setAsking(false),
      onConfirm: () => {
        remove(current.id).then(
          () => {
            onClose();
            showToast(t.removed);
          },
          (error: unknown) => showToast(errorText(error), 'error'),
        );
      },
    });
  };

  const goToPerson = (index: number) => {
    if (index >= stories.length) return onClose();
    setPerson(Math.max(0, index));
    setFrame(0);
    setTyping(false);
  };
  const next = () => (frame + 1 < frames.length ? setFrame(frame + 1) : goToPerson(person + 1));
  const previous = () => {
    if (frame > 0) return setFrame(frame - 1);
    if (person === 0) return setReplays((count) => count + 1);
    goToPerson(person - 1);
  };

  // The timer reads the latest `next` without starting again when it changes.
  const onFrameEnd = useRef(next);
  useEffect(() => {
    onFrameEnd.current = next;
  });

  useEffect(() => {
    markSeen(userId);
  }, [markSeen, userId]);

  const playing = useRef('');
  const turn = `${current.id}:${replays}`;
  useEffect(() => {
    // On phones a value read right after being written is still the old one, so a new frame
    // must not ask how much is left: it is the full time.
    const isNew = playing.current !== turn;
    playing.current = turn;
    if (isNew) progress.set(0);
    if (paused) return;
    const left = isNew ? 1 : 1 - progress.get();
    const end = () => onFrameEnd.current();
    progress.set(
      withTiming(
        1,
        {
          duration: FRAME_MS * left,
          easing: Easing.linear,
          // It is a clock, not decoration: without it every story would end at once.
          reduceMotion: ReduceMotion.Never,
        },
        (finished) => {
          if (finished) scheduleOnRN(end);
        },
      ),
    );
    return () => cancelAnimation(progress);
  }, [paused, progress, turn]);

  const onSwipe = (x: number, y: number) => {
    setDragging(false);
    if (y > 110 && y > Math.abs(x)) return onClose();
    dragY.set(withSpring(0, motion.spring));
    if (x < -60) goToPerson(person + 1);
    else if (x > 60) goToPerson(person - 1);
  };
  const onSwipeStart = () => {
    swiped.current = true;
    setDragging(true);
  };
  const pan = usePanGesture({
    activeOffsetX: [-16, 16],
    activeOffsetY: [-16, 16],
    onActivate: () => {
      scheduleOnRN(onSwipeStart);
    },
    onUpdate: ({ translationY }) => {
      dragY.set(Math.max(0, translationY));
    },
    onDeactivate: ({ translationX, translationY, canceled }) => {
      scheduleOnRN(onSwipe, canceled ? 0 : translationX, canceled ? 0 : translationY);
    },
  });
  const dragStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: dragY.get() }, { scale: 1 - Math.min(0.12, dragY.get() / 2400) }],
  }));

  const tapZone = (move: () => void) => ({
    onPressIn: () => {
      swiped.current = false;
    },
    onPress: () => {
      if (swiped.current) return;
      // With the keyboard open, a tap only puts it away.
      if (typing) Keyboard.dismiss();
      else move();
    },
    onLongPress: () => setHeld(true),
    onPressOut: () => setHeld(false),
    delayLongPress: 180,
  });

  return (
    <KeyboardAvoidingView
      behavior="padding"
      testID="screen-story"
      style={[styles.root, { backgroundColor: colors.bg }]}
    >
      <Animated.View style={[styles.root, dragStyle]}>
        <GestureDetector gesture={pan}>
          <View collapsable={false} style={styles.stage}>
            <StoryBackdrop frame={current} seed={current.id} />
            <View style={styles.message}>
              <Text style={storyText} testID="story-text">
                {current.text}
              </Text>
            </View>
            <View style={styles.zones}>
              <Pressable
                {...tapZone(previous)}
                accessibilityRole="button"
                accessibilityLabel={t.previous}
                testID="story-previous"
                style={styles.zonePrevious}
              />
              <Pressable
                {...tapZone(next)}
                accessibilityRole="button"
                accessibilityLabel={t.next}
                testID="story-next"
                style={styles.zoneNext}
              />
            </View>
          </View>
        </GestureDetector>

        <View style={[styles.top, { paddingTop: insets.top + space.md }]}>
          <View aria-hidden style={styles.bars}>
            {frames.map((item, i) => (
              <Bar
                key={item.id}
                state={i < frame ? 'full' : i > frame ? 'empty' : 'running'}
                progress={progress}
              />
            ))}
          </View>
          <View style={styles.author}>
            <Avatar id={author.id} name={author.name} size="sm" />
            <View style={styles.flex}>
              <Text variant="headline" testID="story-author">
                {author.name}
              </Text>
              <Text variant="callout">{timeAgo(current.createdAt)}</Text>
            </View>
            {story.isMine ? null : (
              <SafetyButton
                target="story"
                id={current.id}
                person={author}
                onLeave={onClose}
                onBlocked={onClose}
                onOpenChange={setAsking}
              />
            )}
            <IconButton icon={X} label={copy.common.close} onPress={onClose} testID="story-close" />
          </View>
        </View>

        {story.isMine ? (
          <View style={[styles.own, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
            <Button
              variant="secondary"
              icon={Trash2}
              label={t.remove}
              style={styles.center}
              testID="story-remove"
              onPress={askToRemove}
            />
          </View>
        ) : (
          <Reply
            key={userId}
            userId={userId}
            name={author.name.split(' ')[0]}
            onTyping={setTyping}
          />
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function Bar({
  state,
  progress,
}: {
  state: 'full' | 'empty' | 'running';
  progress: SharedValue<number>;
}) {
  const { colors } = useTheme();
  const fill = useAnimatedStyle(() => ({
    width: `${(state === 'full' ? 1 : state === 'empty' ? 0 : progress.get()) * 100}%`,
  }));
  return (
    <View style={[styles.bar, { backgroundColor: colors.muted }]}>
      <Animated.View style={[styles.barFill, { backgroundColor: colors.ink }, fill]} />
    </View>
  );
}

function Reply({
  userId,
  name,
  onTyping,
}: {
  userId: string;
  name: string;
  onTyping: (typing: boolean) => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { mutateAsync: reply } = useReplyToStory();
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const ready = text.trim().length > 0;

  const send = () => {
    if (!ready) return;
    // The story may be over before the answer comes, so nothing here depends on this component.
    reply({ userId, text }).then(
      () => showToast(t.sent),
      () => {
        setText(text);
        showToast(copy.common.error, 'error');
      },
    );
    setText('');
    input.current?.blur();
  };

  return (
    <View style={[styles.reply, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <View style={[styles.field, { borderColor: colors.muted, backgroundColor: colors.glass }]}>
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          onFocus={() => onTyping(true)}
          onBlur={() => onTyping(false)}
          placeholder={t.reply(name)}
          placeholderTextColor={colors.ink}
          accessibilityLabel={t.reply(name)}
          keyboardAppearance="dark"
          selectionColor={colors.ink}
          maxLength={300}
          returnKeyType="send"
          onSubmitEditing={send}
          testID="story-reply"
          style={[typography.body, styles.input, { color: colors.ink }]}
        />
        {ready ? (
          <PressableScale
            onPress={send}
            accessibilityLabel={t.send}
            hitSlop={4}
            testID="story-send"
            style={[styles.send, { backgroundColor: colors.ink }]}
          >
            <ArrowUp size={20} color={colors.bg} strokeWidth={2} />
          </PressableScale>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  stage: { flex: 1, overflow: 'hidden' },
  message: {
    position: 'absolute',
    left: layout.gutter,
    right: layout.gutter,
    bottom: 120,
  },
  zones: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row' },
  zonePrevious: { flex: 1 },
  zoneNext: { flex: 2 },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    gap: space.md,
    paddingHorizontal: layout.gutter,
    pointerEvents: 'box-none',
  },
  bars: { flexDirection: 'row', gap: space.xs },
  bar: { flex: 1, height: 3, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: '100%' },
  author: { flexDirection: 'row', alignItems: 'center', gap: space.md, pointerEvents: 'box-none' },
  own: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  center: { alignSelf: 'center' },
  reply: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: layout.gutter,
    pointerEvents: 'box-none',
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingLeft: space.lg,
    paddingRight: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    lineHeight: undefined,
    fontSize: 16,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
