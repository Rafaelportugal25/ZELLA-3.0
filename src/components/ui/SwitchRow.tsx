import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { layout, motion, radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface SwitchRowProps {
  label: string;
  text?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  testID?: string;
}

const KNOB = 22;
const INSET = 3;
const TRACK = 50;

/** One setting that is on or off. The whole line is the target. */
export function SwitchRow({ label, text, value, onChange, testID }: SwitchRowProps) {
  const { colors } = useTheme();
  const position = useSharedValue(Number(value));
  useEffect(() => {
    position.set(withSpring(Number(value), motion.spring));
  }, [position, value]);
  const knob = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() * (TRACK - KNOB - INSET * 2 - 2) }],
  }));
  return (
    <PressableScale
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityLabel={text ? `${label}. ${text}` : label}
      accessibilityState={{ checked: value }}
      aria-checked={value}
      testID={testID}
      style={styles.row}
    >
      <View style={styles.text}>
        <Text variant="h3">{label}</Text>
        {text ? (
          <Text variant="caption" color="muted">
            {text}
          </Text>
        ) : null}
      </View>
      <View
        style={[
          styles.track,
          {
            backgroundColor: value ? colors.brandFill : colors.surface,
            borderColor: value ? colors.brandFill : colors.muted,
          },
        ]}
      >
        <Animated.View
          style={[styles.knob, { backgroundColor: value ? colors.onFill : colors.muted }, knob]}
        />
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch + space.md,
    paddingVertical: space.sm,
  },
  text: { flex: 1, gap: 2 },
  track: {
    width: TRACK,
    height: KNOB + INSET * 2 + 2,
    padding: INSET,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  knob: { width: KNOB, height: KNOB, borderRadius: radius.pill },
});
