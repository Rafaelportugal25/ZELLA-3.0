import { BlurView } from 'expo-blur';
import { Image, type ImageSource } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { gradients, radius, space, ThemeScope, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';

export interface CardProps {
  children: ReactNode;
  variant?: 'surface' | 'raised' | 'glass' | 'photo';
  /** Background for `photo`. Without it the card falls back to the blue hero gradient. */
  image?: ImageSource | number;
  onPress?: () => void;
  accessibilityLabel?: string;
  hero?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const fill = StyleSheet.absoluteFill;

export function Card({
  children,
  variant = 'surface',
  image,
  onPress,
  accessibilityLabel,
  hero = false,
  style,
  testID,
}: CardProps) {
  const { colors, isDark } = useTheme();
  const corner = hero ? radius.hero : radius.card;

  const box: ViewStyle[] = [styles.base, { borderRadius: corner }];
  if (variant === 'surface') {
    box.push({
      backgroundColor: colors.surface,
      borderColor: isDark ? colors.line : colors.surface,
    });
  }
  if (variant === 'raised') {
    box.push({ backgroundColor: colors.surfaceRaised, borderColor: colors.line });
    if (!isDark) box.push({ boxShadow: `0px 8px 24px ${colors.shadow}` });
  }
  if (variant === 'glass') {
    box.push({ backgroundColor: colors.glass, borderColor: colors.line, overflow: 'hidden' });
  }
  if (variant === 'photo') {
    box.push(styles.photo, { borderColor: isDark ? colors.line : 'transparent' });
  }

  const content = (
    <>
      {variant === 'glass' && Platform.OS === 'ios' ? (
        <BlurView intensity={20} tint={isDark ? 'dark' : 'light'} style={fill} />
      ) : null}
      {variant === 'photo' ? (
        <>
          {image ? (
            <Image source={image} style={fill} contentFit="cover" />
          ) : (
            <LinearGradient colors={gradients.heroBlue} style={fill} />
          )}
          <LinearGradient colors={gradients.photoScrim} style={fill} />
        </>
      ) : null}
      {/* Text over photos is always light, whatever the app theme. */}
      {variant === 'photo' ? <ThemeScope scheme="dark">{children}</ThemeScope> : children}
    </>
  );

  if (onPress) {
    return (
      <PressableScale
        onPress={onPress}
        accessibilityLabel={accessibilityLabel}
        testID={testID}
        style={[box, style]}
      >
        {content}
      </PressableScale>
    );
  }
  return (
    <View accessibilityLabel={accessibilityLabel} testID={testID} style={[box, style]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { padding: space.lg, borderWidth: 1 },
  photo: { overflow: 'hidden', justifyContent: 'flex-end', minHeight: 180 },
});
