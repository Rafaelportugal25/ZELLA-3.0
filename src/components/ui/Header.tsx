import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { copy } from '@/lib/copy';
import { layout, space, useTheme } from '@/theme';

import { IconButton } from './IconButton';
import { Text } from './Text';

export interface HeaderProps {
  title?: string;
  /** Takes the place of the title, e.g. a progress bar. */
  center?: ReactNode;
  /** On the left, e.g. an avatar that opens the profile. */
  leading?: ReactNode;
  /** Shows the back button. */
  onBack?: () => void;
  /** The top of the screen is a photo, so the back button is glass. */
  onPhoto?: boolean;
  /** IconButtons on the right. */
  actions?: ReactNode;
}

const SHRINK_AT = 48;

/** Large title that shrinks, over a background that fades in, as the screen scrolls. */
export function Header({
  title,
  center,
  leading,
  onBack,
  onPhoto = false,
  actions,
  scrollY,
}: HeaderProps & { scrollY: SharedValue<number> }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const backdrop = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [0, SHRINK_AT], [0, 1], Extrapolation.CLAMP),
  }));
  const shrink = useAnimatedStyle(() => ({
    transform: [
      { scale: interpolate(scrollY.get(), [0, SHRINK_AT], [1, 0.72], Extrapolation.CLAMP) },
    ],
  }));

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.backdrop,
          { backgroundColor: colors.bg, borderBottomColor: colors.line },
          backdrop,
        ]}
      />
      <View style={styles.row}>
        {onBack ? (
          <IconButton
            variant={onPhoto ? 'onPhoto' : 'plain'}
            icon={ChevronLeft}
            label={copy.common.back}
            onPress={onBack}
            testID="header-back"
          />
        ) : null}
        {leading}
        {center ? (
          <View style={styles.title}>{center}</View>
        ) : (
          <Animated.View style={[styles.title, shrink]}>
            <Text variant="title" numberOfLines={1}>
              {title}
            </Text>
          </Animated.View>
        )}
        {actions ? <View style={styles.actions}>{actions}</View> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, pointerEvents: 'box-none' },
  backdrop: { borderBottomWidth: 1, pointerEvents: 'none' },
  row: {
    height: layout.headerHeight,
    paddingHorizontal: layout.gutter,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  title: { flex: 1, transformOrigin: 'left center' },
  actions: { flexDirection: 'row', gap: space.sm },
});
