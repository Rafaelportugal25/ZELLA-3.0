import { Check, Sparkles } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { radius, space, useTheme } from '@/theme';

import { TypingDots } from '../messages/Bubbles';

const t = copy.coach;

/** One side of the conversation. What the coach attaches goes below its words. */
export function CoachBubble({
  text,
  isMine = false,
  children,
}: {
  text: string;
  isMine?: boolean;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.line, isMine ? styles.mine : null]}>
      <View
        accessible
        accessibilityLabel={`${isMine ? t.you : t.title}. ${text}`}
        testID={isMine ? 'coach-mine' : 'coach-answer'}
        style={[
          styles.bubble,
          isMine
            ? [
                styles.tailMine,
                { backgroundColor: colors.brandFill, borderColor: colors.brandFill },
              ]
            : [styles.tail, { backgroundColor: colors.surface, borderColor: colors.line }],
        ]}
      >
        <Text color={isMine ? 'onFill' : 'ink'}>{text}</Text>
      </View>
      {children}
    </View>
  );
}

/** "pensando…", then what the coach is doing. The last step is the one under way. */
export function Thinking({ steps }: { steps: string[] }) {
  const { colors } = useTheme();
  return (
    <Animated.View
      entering={FadeInDown.duration(160)}
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={[t.thinking, steps.at(-1)].filter(Boolean).join(' ')}
      testID="coach-thinking"
      style={[
        styles.bubble,
        styles.tail,
        styles.thinking,
        { backgroundColor: colors.surface, borderColor: colors.line },
      ]}
    >
      <View style={styles.step}>
        <Sparkles size={16} color={colors.brandText} strokeWidth={2} />
        <Text color="muted">{t.thinking}</Text>
        <TypingDots />
      </View>
      {steps.map((step, i) => (
        <Animated.View key={step} entering={FadeInDown.duration(200)} style={styles.step}>
          {i < steps.length - 1 ? (
            <Check size={16} color={colors.goodText} strokeWidth={2.5} />
          ) : (
            <View style={styles.pending}>
              <View style={[styles.dot, { backgroundColor: colors.brandText }]} />
            </View>
          )}
          <Text style={styles.small}>{step}</Text>
        </Animated.View>
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  line: { gap: space.md, alignItems: 'flex-start' },
  mine: { alignItems: 'flex-end' },
  bubble: {
    maxWidth: '86%',
    paddingHorizontal: space.lg,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  tail: { borderBottomLeftRadius: 6 },
  tailMine: { borderBottomRightRadius: 6 },
  thinking: { alignSelf: 'flex-start', gap: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  pending: { width: 16, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  small: { fontSize: 14, lineHeight: 20 },
});
