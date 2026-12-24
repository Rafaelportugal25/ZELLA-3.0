import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { useTheme } from '@/theme';

const SPARKS = 7;

/** Volt dots thrown outwards by a kudos. `progress` goes from 0 (hidden) to 1 (gone). */
export function Sparks({ progress, reach }: { progress: SharedValue<number>; reach: number }) {
  return (
    <View aria-hidden style={styles.root}>
      {Array.from({ length: SPARKS }, (_, i) => (
        <Spark key={i} progress={progress} angle={(i / SPARKS) * Math.PI * 2} reach={reach} />
      ))}
    </View>
  );
}

function Spark({
  progress,
  angle,
  reach,
}: {
  progress: SharedValue<number>;
  angle: number;
  reach: number;
}) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const t = progress.get();
    return {
      opacity: t === 0 ? 0 : 1 - t,
      transform: [
        { translateX: Math.cos(angle) * reach * t },
        { translateY: Math.sin(angle) * reach * t },
        { scale: 1 - t * 0.5 },
      ],
    };
  });
  return <Animated.View style={[styles.spark, { backgroundColor: colors.volt }, style]} />;
}

const styles = StyleSheet.create({
  root: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  spark: { position: 'absolute', width: 6, height: 6, borderRadius: 3 },
});
