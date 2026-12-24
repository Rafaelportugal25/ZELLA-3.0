import { StyleSheet, View } from 'react-native';

import { formatNumber } from '@/lib/format';
import { fonts, radius, useTheme, type Palette } from '@/theme';

import { Avatar } from './Avatar';
import { Text } from './Text';

interface AvatarStackProps {
  people: { id: string; name: string }[];
  /** Full number of people, when it is more than the ones given. */
  total?: number;
  max?: number;
  /** Color behind the stack, for the gap between avatars. */
  on?: keyof Palette;
}

const SIDE = 32;

/** Overlapped avatars with "+N". Names must be in the text next to it. */
export function AvatarStack({
  people,
  total = people.length,
  max = 4,
  on = 'surface',
}: AvatarStackProps) {
  const { colors } = useTheme();
  const shown = people.slice(0, max);
  const rest = total - shown.length;
  const gap = [styles.item, { borderColor: colors[on] }];
  return (
    <View aria-hidden style={styles.root}>
      {shown.map((person, i) => (
        <View key={person.id} style={[gap, i > 0 ? styles.overlap : null]}>
          <Avatar id={person.id} name={person.name} size="sm" />
        </View>
      ))}
      {rest > 0 ? (
        <View style={[gap, styles.overlap, styles.more, { backgroundColor: colors.track }]}>
          <Text variant="callout" maxFontSizeMultiplier={1} style={styles.count}>
            +{formatNumber(rest)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row' },
  item: { borderWidth: 2, borderRadius: radius.pill },
  overlap: { marginLeft: -8 },
  more: {
    minWidth: SIDE + 4,
    height: SIDE + 4,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontFamily: fonts.semibold, fontSize: 11 },
});
