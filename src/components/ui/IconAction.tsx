import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface IconActionProps {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  /** `primary` is the blue one: at most one per screen. */
  variant?: 'primary' | 'glass';
  size?: 56 | 72 | 96;
  testID?: string;
}

/** Round button with its name below. */
export function IconAction({
  icon: Icon,
  label,
  onPress,
  variant = 'glass',
  size = 56,
  testID,
}: IconActionProps) {
  const { colors } = useTheme();
  const isPrimary = variant === 'primary';
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={label}
      testID={testID}
      style={styles.root}
    >
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            backgroundColor: isPrimary ? colors.blue : colors.surface2,
          },
        ]}
      >
        <Icon
          size={Math.round(size * 0.38)}
          color={isPrimary ? colors.onBlue : colors.ink}
          strokeWidth={2}
        />
      </View>
      <Text variant="callout">{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: space.sm },
  circle: {
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
