import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';

export interface CardProps {
  children: ReactNode;
  /** `raised` sits on top of another surface; `glass` sits on a photo. */
  variant?: 'surface' | 'raised' | 'glass';
  onPress?: () => void;
  accessibilityLabel?: string;
  hero?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Plain surface, with no border and no shadow: the tone does the separation. */
export function Card({
  children,
  variant = 'surface',
  onPress,
  accessibilityLabel,
  hero = false,
  style,
  testID,
}: CardProps) {
  const { colors } = useTheme();
  const background =
    variant === 'raised' ? colors.surface2 : variant === 'glass' ? colors.glass : colors.surface;
  const box: StyleProp<ViewStyle> = [
    styles.base,
    { borderRadius: hero ? radius.xl : radius.lg, backgroundColor: background },
    variant === 'glass' ? { borderWidth: 1, borderColor: colors.glassLine } : null,
    style,
  ];
  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={box}
      >
        {children}
      </PressableScale>
    );
  }
  return (
    <View accessibilityLabel={accessibilityLabel} testID={testID} style={box}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ base: { padding: space.lg } });
