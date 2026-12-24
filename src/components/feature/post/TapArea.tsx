import { Zap } from 'lucide-react-native';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme';

import { Sparks } from './Sparks';

/** Longest pause between the two taps of a double tap. */
const DOUBLE_TAP_MS = 260;

interface TapAreaProps {
  children: ReactNode;
  accessibilityLabel: string;
  /** Left out where the media is already open. */
  onOpen?: () => void;
  onKudos: () => void;
  onHold: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Media of a post: one tap opens, two give kudos, holding offers the reactions. */
export function TapArea({
  children,
  accessibilityLabel,
  onOpen,
  onKudos,
  onHold,
  style,
  testID,
}: TapAreaProps) {
  const { colors } = useTheme();
  const waiting = useRef<ReturnType<typeof setTimeout> | null>(null);
  const burst = useSharedValue(0);
  const sparks = useSharedValue(0);

  useEffect(
    () => () => {
      if (waiting.current) clearTimeout(waiting.current);
    },
    [],
  );

  const onPress = () => {
    if (waiting.current) {
      clearTimeout(waiting.current);
      waiting.current = null;
      burst.set(
        withSequence(
          withSpring(1, { damping: 9, stiffness: 220 }),
          withDelay(260, withTiming(0, { duration: 180 })),
        ),
      );
      sparks.set(withSequence(withTiming(0, { duration: 0 }), withTiming(1, { duration: 520 })));
      onKudos();
      return;
    }
    waiting.current = setTimeout(() => {
      waiting.current = null;
      onOpen?.();
    }, DOUBLE_TAP_MS);
  };

  const burstStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, burst.get() * 2),
    transform: [{ scale: burst.get() }, { rotate: '-8deg' }],
  }));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onHold}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={style}
    >
      {children}
      <View style={styles.burst}>
        <Sparks progress={sparks} reach={96} />
        <Animated.View style={[styles.bolt, { backgroundColor: colors.brandFill }, burstStyle]}>
          <Zap size={44} color={colors.onFill} fill={colors.onFill} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  burst: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  bolt: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
