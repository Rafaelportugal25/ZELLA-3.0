import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { space, useTheme } from '@/theme';

import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

export interface EmptyStateProps {
  title: string;
  text: string;
  cta?: { label: string; onPress: () => void; variant?: ButtonVariant; testID?: string };
}

export function EmptyState({ title, text, cta }: EmptyStateProps) {
  return (
    <View style={styles.root}>
      <TrackArt />
      <Text variant="headline" accessibilityRole="header" align="center">
        {title}
      </Text>
      <Text color="muted" align="center" style={styles.text}>
        {text}
      </Text>
      {cta ? (
        <Button
          label={cta.label}
          onPress={cta.onPress}
          variant={cta.variant ?? 'secondary'}
          testID={cta.testID}
          style={styles.cta}
        />
      ) : null}
    </View>
  );
}

/** Running-track lanes with an athlete's dot on the inside lane. */
function TrackArt() {
  const { colors } = useTheme();
  const lane = (inset: number) => {
    const r = 44 - inset;
    return `M56 ${50 - r}H124A${r} ${r} 0 0 1 124 ${50 + r}H56A${r} ${r} 0 0 1 56 ${50 - r}Z`;
  };
  return (
    <Svg width={180} height={100} viewBox="0 0 180 100" style={styles.art} aria-hidden>
      {[0, 10, 20].map((inset) => (
        <Path key={inset} d={lane(inset)} fill="none" stroke={colors.line} strokeWidth={2} />
      ))}
      <Path
        d="M56 26H124A24 24 0 0 1 148 50"
        fill="none"
        stroke={colors.blue}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Circle cx={148} cy={50} r={10} fill={colors.blue} opacity={0.25} />
      <Circle cx={148} cy={50} r={5} fill={colors.ink} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', paddingVertical: space.xxxl, paddingHorizontal: space.lg },
  art: { marginBottom: space.xxl },
  text: { marginTop: space.sm, maxWidth: 290 },
  cta: { marginTop: space.xxl, alignSelf: 'center' },
});
