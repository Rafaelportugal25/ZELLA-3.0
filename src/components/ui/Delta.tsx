import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { fonts, space, useTheme } from '@/theme';

import { Text } from './Text';

interface DeltaProps {
  text: string;
  /** Without a direction there is no arrow: nothing changed. */
  direction?: 'up' | 'down';
  isGood: boolean;
}

/** The arrow follows the number; the color follows what is good for the athlete (blue) or not (ink). */
export function Delta({ text, direction, isGood }: DeltaProps) {
  const { colors } = useTheme();
  const color = !direction ? 'muted' : isGood ? 'blueText' : 'ink';
  return (
    <View style={styles.root}>
      {direction ? (
        <Svg width={8} height={7} viewBox="0 0 8 7">
          <Path d={direction === 'up' ? 'M4 0L8 7H0Z' : 'M4 7L0 0H8Z'} fill={colors[color]} />
        </Svg>
      ) : null}
      <Text variant="callout" color={color} style={styles.text}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  text: { fontFamily: fonts.semibold, fontVariant: ['tabular-nums'] },
});
