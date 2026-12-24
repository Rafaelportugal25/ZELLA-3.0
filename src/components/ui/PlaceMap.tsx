import { MapPin } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';

import { createRandom } from '@/lib/random';
import { useTheme } from '@/theme';

interface PlaceMapProps {
  /** The same place always gets the same streets. */
  seed: string;
  accessibilityLabel: string;
}

const W = 360;
const H = 130;

/** Drawn streets with a pin in the middle. Fills its parent. No map service involved. */
export function PlaceMap({ seed, accessibilityLabel }: PlaceMapProps) {
  const { colors, isDark } = useTheme();
  const random = createRandom(`place:${seed}`);
  const tilt = random.between(-20, 20);
  const park = { x: random.between(20, 240), y: random.between(0, 70) };
  const streets = [true, false].flatMap((vertical) =>
    Array.from({ length: 12 }, (_, i) => ({
      vertical,
      at: -120 + i * 50 + random.between(-10, 10),
      wide: random.chance(0.25),
    })),
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.fill}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <Rect width={W} height={H} fill={isDark ? colors.surfaceRaised : colors.track} />
        <G transform={`rotate(${tilt} ${W / 2} ${H / 2})`}>
          <Rect {...park} width={92} height={52} rx={10} fill={colors.good} opacity={0.14} />
          {streets.map(({ vertical, at, wide }, i) => (
            <Path
              key={i}
              d={vertical ? `M${at} -200V400` : `M-200 ${at}H600`}
              stroke={isDark ? colors.line : colors.surface}
              strokeWidth={wide ? 8 : 3}
            />
          ))}
        </G>
      </Svg>
      <View style={styles.center}>
        <View style={[styles.halo, { backgroundColor: colors.brand }]} />
        <View style={[styles.pin, { backgroundColor: colors.brandFill }]}>
          <MapPin size={18} color={colors.onFill} strokeWidth={2} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  center: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halo: { position: 'absolute', width: 64, height: 64, borderRadius: 32, opacity: 0.22 },
  pin: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
