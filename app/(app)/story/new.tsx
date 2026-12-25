import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { X } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';

import { AddPhoto } from '@/components/feature/create/AddPhoto';
import { useLeaveGuard } from '@/components/feature/create/use-leave-guard';
import { usePublish } from '@/components/feature/create/use-publish';
import { StoryBackdrop } from '@/components/feature/story/StoryBackdrop';
import { storyText } from '@/components/feature/story/story-text';
import { Button, IconButton, PressableScale, Screen, Text, Photo } from '@/components/ui';
import { useAddStory, useMe } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { cameraRoll } from '@/lib/photos';
import { layout, radius, space, storyGradients, ThemeScope, useTheme } from '@/theme';
import type { NewStoryFrame, SportId } from '@/types/models';

const t = copy.storyForm;
type Backdrop = Pick<NewStoryFrame, 'sport' | 'photo' | 'gradient'>;
const gradientIds = Object.keys(storyGradients) as (keyof typeof storyGradients)[];

/** Always dark, like the viewer: what you see is what your friends will see. */
export default function StoryNewScreen() {
  return (
    <ThemeScope scheme="dark">
      <StatusBar style="light" />
      <StoryEditor />
    </ThemeScope>
  );
}

function StoryEditor() {
  const { colors } = useTheme();
  const publish = usePublish();
  const { mutateAsync: save, isPending } = useAddStory();
  const mine: SportId[] = useMe().data?.sports ?? ['run'];
  const input = useRef<TextInputInstance>(null);
  const [text, setText] = useState('');
  const [backdrop, setBackdrop] = useState<Partial<Backdrop>>({ gradient: 'blue' });
  const frame: Backdrop = { sport: mine[0], ...backdrop };
  const message = text.trim();
  const leave = useLeaveGuard(message.length > 0 || Boolean(frame.photo));
  // A few pictures of each sport of the person.
  const demoPhotos = mine.slice(0, 4).flatMap((sport) =>
    cameraRoll(sport)
      .slice(0, 3)
      .map((photo) => ({ sport, photo })),
  );

  const isReal = useIsReal();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string[]>([]);
  const photos = isReal ? sent.map((photo) => ({ sport: mine[0], photo })) : demoPhotos;

  return (
    <Screen
      name="story-new"
      scroll={false}
      contentStyle={styles.stage}
      background={<StoryBackdrop frame={frame} seed="story" />}
      footer={
        <View style={styles.tray}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            accessibilityLabel={t.background}
            style={styles.row}
            contentContainerStyle={styles.rowContent}
          >
            {isReal ? (
              <AddPhoto
                bucket="stories"
                shape={[9, 16]}
                small
                onBusy={setSending}
                onDone={(photo) => {
                  setSent((all) => [...all, photo]);
                  setBackdrop({ sport: mine[0], photo });
                }}
                style={styles.swatch}
              />
            ) : null}
            {gradientIds.map((id) => (
              <Swatch
                key={id}
                label={`${t.background}: ${t.gradients[id]}`}
                selected={frame.gradient === id}
                testID={`story-bg-${id}`}
                onPress={() => setBackdrop({ gradient: id })}
              >
                <LinearGradient colors={storyGradients[id]} style={StyleSheet.absoluteFill} />
              </Swatch>
            ))}
            {photos.map(({ sport, photo }, i) => (
              <Swatch
                key={photo}
                label={copy.editor.photo(i + 1)}
                selected={frame.photo === photo}
                testID={`story-photo-${i}`}
                onPress={() => setBackdrop({ sport, photo })}
              >
                <Photo sport={sport} seed={photo} />
              </Swatch>
            ))}
          </ScrollView>
          <Button
            variant="primary"
            full
            size="lg"
            label={t.publish}
            disabled={sending || (!message && !frame.photo)}
            loading={isPending}
            testID="publish"
            onPress={() => void publish(() => save({ ...frame, text: message }), t.published)}
          />
        </View>
      }
    >
      <View style={styles.close}>
        <IconButton icon={X} label={copy.common.close} onPress={leave} testID="story-leave" />
      </View>
      {/* The text sits at the bottom, as in the viewer, and a tap anywhere starts it. */}
      <Pressable
        onPress={() => input.current?.focus()}
        accessible={false}
        tabIndex={-1}
        style={styles.canvas}
      >
        <View>
          {/* Invisible copy: it gives the field the height of its text on every platform. */}
          <Text aria-hidden style={[storyText, styles.sizer]}>
            {`${text || t.placeholder}\u200b`}
          </Text>
          <TextInput
            ref={input}
            multiline
            value={text}
            onChangeText={setText}
            placeholder={t.placeholder}
            placeholderTextColor={colors.ink}
            accessibilityLabel={t.placeholder}
            selectionColor={colors.blue}
            keyboardAppearance="dark"
            maxLength={100}
            testID="story-input"
            style={[storyText, styles.input, { color: colors.ink }]}
          />
        </View>
      </Pressable>
    </Screen>
  );
}

interface SwatchProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
  children: ReactNode;
}

function Swatch({ label, selected, onPress, testID, children }: SwatchProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      testID={testID}
      style={[styles.swatch, { borderColor: selected ? colors.ink : colors.line }]}
    >
      {children}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  stage: { paddingBottom: space.xxl },
  close: { alignItems: 'flex-end', paddingTop: space.md },
  canvas: { flex: 1, justifyContent: 'flex-end' },
  sizer: { opacity: 0 },
  input: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 0,
    textAlignVertical: 'top',
    // `outlineWidth` alone does not remove the ring that browsers draw.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  tray: { gap: space.md },
  row: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  rowContent: { paddingHorizontal: layout.gutter, gap: space.sm },
  swatch: {
    width: 48,
    height: 64,
    borderRadius: radius.md - 4,
    borderWidth: 2,
    overflow: 'hidden',
  },
});
