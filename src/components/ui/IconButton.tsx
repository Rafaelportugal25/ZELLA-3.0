import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { formatNumber } from '@/lib/format';
import { fonts, radius, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface IconButtonProps {
  icon: LucideIcon;
  /** Read by screen readers; required because there is no visible text. */
  label: string;
  onPress: () => void;
  /** Unread counter. Hidden at zero. */
  badge?: number;
  testID?: string;
}

/** 40 x 40 glass circle used in headers (44 pt target through hitSlop). */
export function IconButton({ icon: Icon, label, onPress, badge = 0, testID }: IconButtonProps) {
  const { colors, isDark } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      hitSlop={2}
      accessibilityLabel={badge > 0 ? `${label}, ${formatNumber(badge)}` : label}
      style={[
        styles.circle,
        { backgroundColor: isDark ? colors.glass : colors.surface, borderColor: colors.line },
      ]}
    >
      <Icon size={20} color={colors.ink} strokeWidth={1.75} />
      {badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.volt, borderColor: colors.bg }]}>
          <Text variant="caption" color="voltInk" maxFontSizeMultiplier={1} style={styles.count}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 14 },
});
