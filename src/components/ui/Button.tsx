import type { LucideIcon } from 'lucide-react-native';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, space, useTheme, type Palette } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'dark' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  /** Says more than the label, e.g. to whom. */
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: LucideIcon;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  /** Stretch to the container width. */
  full?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const variants: Record<
  ButtonVariant,
  { background?: keyof Palette; border?: keyof Palette; text: keyof Palette }
> = {
  primary: { background: 'volt', text: 'voltInk' },
  secondary: { background: 'brandFill', text: 'onFill' },
  dark: { background: 'solid', text: 'onSolid' },
  outline: { border: 'line', text: 'ink' },
  ghost: { text: 'ink' },
  danger: { background: 'badFill', text: 'onFill' },
};

const sizes: Record<ButtonSize, { height: number; padding: number; icon: number; font: number }> = {
  sm: { height: 36, padding: space.lg, icon: 16, font: 14 },
  md: { height: 48, padding: space.xl, icon: 18, font: 15 },
  lg: { height: 56, padding: space.xxl, icon: 20, font: 16 },
};

export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  full = false,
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
      // Small buttons are 36 pt tall; the slop brings the target to 44 pt.
      hitSlop={size === 'sm' ? 4 : undefined}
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
      <View style={[styles.content, loading ? styles.hidden : null]}>
        {iconPosition === 'left' ? icon : null}
        <Text variant="h3" color={look.text} numberOfLines={1} style={{ fontSize: dims.font }}>
          {label}
        </Text>
        {iconPosition === 'right' ? icon : null}
      </View>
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
  hidden: { opacity: 0 },
  disabled: { opacity: 0.4 },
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
