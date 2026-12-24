import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  type DimensionValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { copy } from '@/lib/copy';
import { radius, useTheme } from '@/theme';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  round?: number;
  style?: StyleProp<ViewStyle>;
}

/** Placeholder with a sliding highlight. */
export function Skeleton({ width = '100%', height = 16, round = 8, style }: SkeletonProps) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [measured, setMeasured] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduced) return;
    progress.set(
      withRepeat(withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.ease) }), -1),
    );
    return () => cancelAnimation(progress);
  }, [progress, reduced]);

  const shine = useAnimatedStyle(() => ({
    transform: [{ translateX: (progress.get() * 2 - 1) * measured }],
  }));

  return (
    <View
      aria-label={copy.common.loading}
      accessibilityRole="progressbar"
      onLayout={(e) => setMeasured(e.nativeEvent.layout.width)}
      style={[
        styles.box,
        {
          width,
          height,
          borderRadius: Math.min(round, radius.card),
          backgroundColor: colors.track,
        },
        style,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, shine]}>
        <LinearGradient
          colors={['transparent', colors.shimmer, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden' } });
