import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { createRandom } from '@/lib/random';
import { radius, space, ThemeScope, useTheme } from '@/theme';

interface QrCodeProps {
  /** The same seed always gives the same drawing. */
  seed: string;
  accessibilityLabel: string;
  size?: number;
}

const N = 25;
const EYES = [
  [0, 0],
  [N - 7, 0],
  [0, N - 7],
];

/** Looks like a QR code, but holds no data: it is only for the demo. */
export function QrCode(props: QrCodeProps) {
  // Always dark on white, as a real one must be.
  return (
    <ThemeScope scheme="light">
      <Code {...props} />
    </ThemeScope>
  );
}

function Code({ seed, accessibilityLabel, size = 200 }: QrCodeProps) {
  const { colors } = useTheme();
  const random = createRandom(`qr:${seed}`);
  let modules = '';
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const inEye = EYES.some(
        ([ex, ey]) => x >= ex - 1 && x <= ex + 7 && y >= ey - 1 && y <= ey + 7,
      );
      if (random.chance(0.48) && !inEye) modules += `M${x} ${y}h1v1h-1z`;
    }
  }
  // Ring and center of each corner mark; the inner square runs the other way, so it is a hole.
  const eyes = EYES.map(
    ([x, y]) => `M${x} ${y}h7v7h-7zM${x + 1} ${y + 1}v5h5v-5zM${x + 2} ${y + 2}h3v3h-3z`,
  ).join('');
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.paper, { backgroundColor: colors.bg }]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${N} ${N}`}>
        <Path d={modules + eyes} fill={colors.ink} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { padding: space.lg, borderRadius: radius.card, alignSelf: 'center' },
});
