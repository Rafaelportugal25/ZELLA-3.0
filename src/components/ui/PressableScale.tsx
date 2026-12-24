import { type ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type Insets,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { haptic } from '@/lib/haptics';
import { motion } from '@/theme';

const isWeb = Platform.OS === 'web';

/** Browsers ignore `hitSlop`, so there an invisible child reaches as far. */
const reach = (slop: Insets | number) => {
  const {
    top = 0,
    right = 0,
    bottom = 0,
    left = 0,
  } = typeof slop === 'number' ? { top: slop, right: slop, bottom: slop, left: slop } : slop;
  return { top: -top, right: -right, bottom: -bottom, left: -left };
};

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export interface PressableScaleProps extends Omit<
  PressableProps,
  'style' | 'children' | 'onPress'
> {
  onPress: (event: GestureResponderEvent) => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  /** Set to false for frequent, low-value taps. */
  hapticFeedback?: boolean;
}

/** Base for everything tappable: scales to 0.97 and gives a light haptic. */
export function PressableScale({
  onPress,
  style,
  children,
  hapticFeedback = true,
  disabled,
  hitSlop,
  ...rest
}: PressableScaleProps) {
  const pressed = useSharedValue(0);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - pressed.get() * (1 - motion.pressScale) }],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="button"
      {...rest}
      disabled={disabled}
      hitSlop={hitSlop}
      onPressIn={() => pressed.set(withSpring(1, motion.spring))}
      onPressOut={() => pressed.set(withSpring(0, motion.spring))}
      onPress={(event) => {
        if (hapticFeedback) haptic.light();
        onPress(event);
      }}
      style={[style, animatedStyle]}
    >
      {isWeb && hitSlop ? <View aria-hidden style={[styles.slop, reach(hitSlop)]} /> : null}
      {children}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({ slop: { position: 'absolute' } });
