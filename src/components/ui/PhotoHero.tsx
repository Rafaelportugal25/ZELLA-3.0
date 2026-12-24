import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, space, ThemeScope } from '@/theme';

import { Photo, type PhotoProps } from './Photo';
import { PhotoCredit } from './PhotoCredit';
import { PhotoShade } from './PhotoShade';

interface PhotoHeroProps extends Pick<PhotoProps, 'seed' | 'sport' | 'city'> {
  height?: number;
  /** Blue light over the top half. Only for the heroes, never in the feed. */
  tone?: boolean;
  /** Buttons over the picture. */
  top?: ReactNode;
  /** Sits at the bottom, over the gradient. Always white text. */
  children?: ReactNode;
  /** Takes back the margins of the screen, to run edge to edge. */
  bleed?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Big photograph with what matters written over its dark end. */
export function PhotoHero({
  seed,
  sport,
  city,
  height = 420,
  tone = false,
  top,
  children,
  bleed = false,
  style,
  testID,
}: PhotoHeroProps) {
  const insets = useSafeAreaInsets();
  return (
    <View
      testID={testID}
      style={[
        styles.root,
        { minHeight: height, paddingTop: insets.top + space.sm },
        bleed ? styles.bleed : null,
        style,
      ]}
    >
      <Photo seed={seed} sport={sport} city={city} />
      <PhotoShade tone={tone} />
      {/* Photos are dark in both themes, so what is on them is always light. */}
      <ThemeScope scheme="dark">
        <View style={styles.top}>{top}</View>
        <View style={styles.bottom}>{children}</View>
        <View style={styles.credit}>
          <PhotoCredit seed={seed} sport={sport} city={city} />
        </View>
      </ThemeScope>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { overflow: 'hidden', justifyContent: 'space-between' },
  bleed: { marginHorizontal: -layout.gutter },
  top: {
    minHeight: layout.minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: layout.gutter,
  },
  bottom: { paddingHorizontal: layout.gutter, paddingBottom: space.xxl },
  credit: { position: 'absolute', right: space.md, top: '46%' },
});
