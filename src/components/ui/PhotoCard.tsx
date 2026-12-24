import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { gradients, radius, scrimStops, space, ThemeScope, useTheme } from '@/theme';

import { Photo, type PhotoProps } from './Photo';
import { PressableScale } from './PressableScale';

interface PhotoCardProps extends Pick<PhotoProps, 'seed' | 'sport' | 'city' | 'thumb'> {
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Shows the white circle with the arrow that means "open". */
  arrow?: boolean;
  /** At the top, over the picture: tags. */
  top?: ReactNode;
  /** On a glass panel at the bottom: numbers. Without it, `children` sits on the gradient. */
  panel?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Photo with rounded corners, with text or numbers over its base. */
export function PhotoCard({
  seed,
  sport,
  city,
  thumb,
  onPress,
  accessibilityLabel,
  arrow = false,
  top,
  panel,
  children,
  style,
  testID,
}: PhotoCardProps) {
  const content = (
    <>
      <Photo seed={seed} sport={sport} city={city} thumb={thumb} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <View style={styles.top}>{top}</View>
        <Base arrow={arrow} panel={panel}>
          {children}
        </Base>
      </ThemeScope>
    </>
  );
  return onPress ? (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={[styles.root, style]}
    >
      {content}
    </PressableScale>
  ) : (
    <View testID={testID} style={[styles.root, style]}>
      {content}
    </View>
  );
}

function Base({ arrow, panel, children }: Pick<PhotoCardProps, 'arrow' | 'panel' | 'children'>) {
  const { colors } = useTheme();
  return (
    <View>
      {children || (arrow && !panel) ? (
        <View style={styles.base}>
          <View style={styles.fill}>{children}</View>
          {arrow && !panel ? <OpenMark /> : null}
        </View>
      ) : null}
      {panel ? (
        <View
          style={[styles.panel, { backgroundColor: colors.glass, borderColor: colors.glassLine }]}
        >
          <View style={styles.fill}>{panel}</View>
          {arrow ? <OpenMark /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** "↗" in a circle: this opens the detail. */
export function OpenMark({ inverted = false, size = 40 }: { inverted?: boolean; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      aria-hidden
      style={[
        styles.mark,
        { width: size, height: size, backgroundColor: inverted ? colors.bg : colors.ink },
      ]}
    >
      <ArrowUpRight size={size * 0.5} color={inverted ? colors.ink : colors.bg} strokeWidth={2} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { borderRadius: radius.lg, overflow: 'hidden', justifyContent: 'space-between' },
  fill: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: space.lg,
  },
  base: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md, padding: space.lg },
  panel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    margin: space.sm,
    marginTop: 0,
    padding: space.md,
    paddingLeft: space.lg,
    borderRadius: radius.lg - space.sm,
    borderWidth: 1,
  },
  mark: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
