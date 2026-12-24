import type { ReactNode } from 'react';
import { ArrowRight, type LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { fonts, radius, space, useTheme, type Palette } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  /** Says more than the label, e.g. to whom. */
  accessibilityLabel?: string;
  onPress: () => void;
  /** `primary` is the blue one: at most one per screen (checked by the e2e). */
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  /** Arrow in a white circle at the end, for the way forward. */
  arrow?: boolean;
  loading?: boolean;
  disabled?: boolean;
  /** Stretch to the container width. */
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  /** In place of the icon, e.g. the logo of another company. */
  mark?: ReactNode;
  testID?: string;
}

const variants: Record<
  ButtonVariant,
  { background?: keyof Palette; border?: keyof Palette; text: keyof Palette }
> = {
  primary: { background: 'blue', text: 'onBlue' },
  secondary: { background: 'surface2', border: 'line', text: 'ink' },
  ghost: { text: 'ink' },
  danger: { background: 'surface2', border: 'line', text: 'danger' },
};

const sizes: Record<ButtonSize, { height: number; padding: number; icon: number; font: number }> = {
  sm: { height: 40, padding: space.lg, icon: 16, font: 14 },
  md: { height: 48, padding: space.xl, icon: 18, font: 15 },
  lg: { height: 56, padding: space.xxl, icon: 20, font: 17 },
};

export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  variant = 'secondary',
  size = 'md',
  icon: Icon,
  iconPosition = 'left',
  arrow = false,
  loading = false,
  disabled = false,
  full = false,
  mark,
  style,
  testID,
}: ButtonProps) {
  const { colors } = useTheme();
  const look = variants[variant];
  const dims = sizes[size];
  const inactive = disabled || loading;
  const icon = Icon ? <Icon size={dims.icon} color={colors[look.text]} strokeWidth={2} /> : null;

  return (
    <PressableScale
      onPress={onPress}
      disabled={inactive}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading }}
      // Small buttons are 40 pt tall; the slop brings the target to 44 pt.
      hitSlop={size === 'sm' ? 2 : undefined}
      style={[
        styles.base,
        {
          height: dims.height,
          paddingHorizontal: dims.padding,
          backgroundColor: look.background ? colors[look.background] : undefined,
          borderColor: look.border ? colors[look.border] : undefined,
          borderWidth: look.border ? 1 : 0,
        },
        full ? styles.full : styles.hug,
        disabled ? styles.disabled : null,
        style,
      ]}
    >
      <View
        testID={variant === 'primary' ? `cta-primary${testID ? `-${testID}` : ''}` : undefined}
        style={[styles.content, loading ? styles.hidden : null]}
      >
        {mark}
        {iconPosition === 'left' ? icon : null}
        <Text
          color={look.text}
          numberOfLines={1}
          style={[styles.label, { fontSize: dims.font, lineHeight: dims.font + 6 }]}
        >
          {label}
        </Text>
        {iconPosition === 'right' ? icon : null}
      </View>
      {arrow && !loading ? (
        <View style={[styles.arrow, { backgroundColor: colors.onBlue }]}>
          <ArrowRight size={18} color={colors.blue} strokeWidth={2.25} />
        </View>
      ) : null}
      {loading ? (
        <View style={styles.spinner}>
          <ActivityIndicator color={colors[look.text]} />
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  hug: { alignSelf: 'flex-start' },
  full: { alignSelf: 'stretch' },
  content: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  label: { fontFamily: fonts.semibold },
  hidden: { opacity: 0 },
  disabled: { opacity: 0.4 },
  arrow: {
    position: 'absolute',
    right: 8,
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spinner: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
