import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { Text } from './Text';

interface DayLineProps {
  /** 0 to 23. */
  hour: number;
}

const FIRST = 5;
const LAST = 23;

/** The day as a line, with a dot on one hour. The hour itself must be written next to it. */
export function DayLine({ hour }: DayLineProps) {
  const { colors } = useTheme();
  const share = Math.min(1, Math.max(0, (hour - FIRST) / (LAST - FIRST)));
  return (
    <View aria-hidden style={styles.root}>
      <View style={styles.track}>
        <View style={[styles.line, { backgroundColor: colors.track }]} />
        <View
          style={[
            styles.line,
            styles.past,
            { width: `${share * 100}%`, backgroundColor: colors.brand },
          ]}
        />
        <View
          style={[
            styles.dot,
            { left: `${share * 100}%`, backgroundColor: colors.ink, borderColor: colors.surface },
          ]}
        />
      </View>
      <View style={styles.ends}>
        {[FIRST, LAST].map((end) => (
          <Text key={end} variant="caption" color="muted">
            {end}h
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.xs },
  track: { height: 16, justifyContent: 'center', marginHorizontal: 7 },
  line: { height: 3, borderRadius: radius.pill },
  past: { position: 'absolute', left: 0 },
  dot: {
    position: 'absolute',
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    borderWidth: 3,
  },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
});
