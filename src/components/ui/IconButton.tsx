import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { formatNumber } from '@/lib/format';
import { fonts, layout, radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface IconButtonProps {
  icon: LucideIcon;
  /** Read by screen readers; required because there is no visible text. */
  label: string;
  onPress: () => void;
  /** Unread counter. Hidden at zero. */
  badge?: number;
  /** `onPhoto` is dark glass, the same in both themes. */
  variant?: 'plain' | 'onPhoto';
  testID?: string;
}

/** 44 x 44 circle used in headers and over photos. */
export function IconButton({
  icon: Icon,
  label,
  onPress,
  badge = 0,
  variant = 'plain',
  testID,
}: IconButtonProps) {
  const { colors } = useTheme();
  const onPhoto = variant === 'onPhoto';
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      accessibilityLabel={badge > 0 ? `${label}, ${formatNumber(badge)}` : label}
      style={[
        styles.circle,
        onPhoto
          ? { backgroundColor: colors.glass, borderWidth: 1, borderColor: colors.glassLine }
          : { backgroundColor: colors.surface2 },
      ]}
    >
      <Icon size={20} color={onPhoto ? colors.onBlue : colors.ink} strokeWidth={1.75} />
      {badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.blue }]}>
          <Text variant="callout" color="onBlue" maxFontSizeMultiplier={1} style={styles.count}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: layout.minTouch,
    height: layout.minTouch,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontFamily: fonts.semibold, fontSize: 10, lineHeight: 14 },
});
