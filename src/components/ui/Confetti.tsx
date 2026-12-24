import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { createRandom } from '@/lib/random';
import { useTheme, type Palette } from '@/theme';

const DURATION = 1700;
const random = createRandom('confetti');
const pieces = Array.from({ length: 28 }, (_, i) => ({
  angle: random.between(-Math.PI * 0.95, -Math.PI * 0.05),
  speed: random.between(130, 330),
  spin: random.between(-540, 540),
  width: random.between(4, 8),
  height: random.between(6, 13),
  color: (['blue', 'blue', 'ink', 'blueText'] satisfies (keyof Palette)[])[i % 4],
}));

/** One burst from the center of its container. Nothing at all with "reduce motion". */
export function Confetti() {
  const reduced = useReducedMotion();
  const time = useSharedValue(0);
  useEffect(() => {
    time.set(withTiming(1, { duration: DURATION, easing: Easing.out(Easing.quad) }));
  }, [time]);
  if (reduced) return null;
  return (
    <View aria-hidden style={styles.layer}>
      {pieces.map((piece, i) => (
        <Piece key={i} piece={piece} time={time} />
      ))}
    </View>
  );
}

function Piece({ piece, time }: { piece: (typeof pieces)[number]; time: SharedValue<number> }) {
  const { colors } = useTheme();
  const style = useAnimatedStyle(() => {
    const t = time.get();
    return {
      opacity: t < 0.65 ? 1 : (1 - t) / 0.35,
      transform: [
        { translateX: Math.cos(piece.angle) * piece.speed * t },
        { translateY: Math.sin(piece.angle) * piece.speed * t + 300 * t * t },
        { rotate: `${piece.spin * t}deg` },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        styles.piece,
        { width: piece.width, height: piece.height, backgroundColor: colors[piece.color] },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  piece: { position: 'absolute', borderRadius: 2 },
});
