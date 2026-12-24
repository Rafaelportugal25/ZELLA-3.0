import { useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { motion } from '@/theme';

interface GrowProps {
  /** Points along the height, or a share (0 to 100) of the parent's width. */
  height?: number;
  widthPercent?: number;
  style?: StyleProp<ViewStyle>;
}

/** Chart bar that grows from zero when it appears. */
export function Grow({ height, widthPercent, style }: GrowProps) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(withTiming(1, { duration: motion.countMs, easing: Easing.out(Easing.cubic) }));
  }, [progress]);
  const size = useAnimatedStyle(() =>
    height === undefined
      ? { width: `${(widthPercent ?? 0) * progress.get()}%` }
      : { height: height * progress.get() },
  );
  return <Animated.View style={[style, size]} />;
}
