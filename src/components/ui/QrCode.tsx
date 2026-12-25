import createQr from 'qrcode-generator';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { radius, space, ThemeScope, useTheme } from '@/theme';

interface QrCodeProps {
  /** What the camera reads. */
  data: string;
  accessibilityLabel: string;
  size?: number;
}

export function QrCode(props: QrCodeProps) {
  // Always dark on white, or many cameras do not read it.
  return (
    <ThemeScope scheme="light">
      <Code {...props} />
    </ThemeScope>
  );
}

function Code({ data, accessibilityLabel, size = 200 }: QrCodeProps) {
  const { colors } = useTheme();
  const code = createQr(0, 'M');
  code.addData(data);
  code.make();
  const side = code.getModuleCount();
  let modules = '';
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) if (code.isDark(y, x)) modules += `M${x} ${y}h1v1h-1z`;
  }
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.paper, { backgroundColor: colors.bg }]}
    >
      <Svg width={size} height={size} viewBox={`0 0 ${side} ${side}`}>
        <Path d={modules} fill={colors.ink} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { padding: space.lg, borderRadius: radius.lg, alignSelf: 'center' },
});
