import { Award } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { copy } from '@/lib/copy';
import { fonts, radius, space, tierColors, useTheme } from '@/theme';
import type { Tier } from '@/types/models';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface LevelBadgeProps {
  tier: Tier;
  /** Opens the history. Without it the badge is only a label. */
  onPress?: () => void;
}

/** Level of the athlete, in its metal. */
export function LevelBadge({ tier, onPress }: LevelBadgeProps) {
  const { colors } = useTheme();
  const name = copy.level.tiers[tier];
  const style = [styles.badge, { backgroundColor: tierColors[tier] }];
  const content = (
    <>
      <Award size={13} color={colors.voltInk} strokeWidth={2.25} />
      <Text variant="caption" color="voltInk" style={styles.text}>
        {name}
      </Text>
    </>
  );
  return onPress ? (
    <PressableScale
      onPress={onPress}
      hitSlop={10}
      accessibilityLabel={`${copy.level.label(name)}. ${copy.level.open}`}
      testID="level-badge"
      style={style}
    >
      {content}
    </PressableScale>
  ) : (
    <View accessible accessibilityLabel={copy.level.label(name)} style={style}>
      {content}
    </View>
  );
}

const STROKE = 4;
const GAP = 4;

interface LevelRingProps {
  tier: Tier;
  /** 0 to 1 on the way to the next level. */
  progress: number;
  /** Side of what goes inside. */
  size: number;
  children: ReactNode;
}

/** Ring around a picture that fills up on the way to the next level. */
export function LevelRing({ tier, progress, size, children }: LevelRingProps) {
  const { colors } = useTheme();
  const side = size + (STROKE + GAP) * 2;
  const r = (side - STROKE) / 2;
  const length = 2 * Math.PI * r;
  const circle = { cx: side / 2, cy: side / 2, r, fill: 'none', strokeWidth: STROKE };
  return (
    <View style={[styles.ring, { width: side, height: side }]}>
      <Svg width={side} height={side} aria-hidden style={styles.circle}>
        <Circle {...circle} stroke={colors.track} />
        <Circle
          {...circle}
          stroke={tierColors[tier]}
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - progress)}
        />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  text: { fontFamily: fonts.bold },
  ring: { alignItems: 'center', justifyContent: 'center' },
  circle: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
});
