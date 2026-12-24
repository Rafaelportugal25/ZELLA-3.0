import { Lock, Medal } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { medals } from '@/data/medals';
import { copy } from '@/lib/copy';
import { space, useTheme } from '@/theme';

import { medalIcons } from './medal-icons';

const t = copy.profile;
const SIZES = { sm: { side: 48, icon: 22 }, md: { side: 68, icon: 30 } } as const;

/** Blue when it was won, grey with a padlock when it was not. */
export function MedalArt({
  id,
  isWon = true,
  size = 'md',
}: {
  id: string;
  isWon?: boolean;
  size?: keyof typeof SIZES;
}) {
  const { colors } = useTheme();
  const Icon = medalIcons[id] ?? Medal;
  const { side, icon } = SIZES[size];
  return (
    <View
      style={[
        styles.art,
        {
          width: side,
          height: side,
          borderRadius: side / 2,
          backgroundColor: isWon ? colors.blue : colors.surface,
          borderColor: isWon ? colors.blueText : colors.line,
        },
      ]}
    >
      <Icon size={icon} color={isWon ? colors.onBlue : colors.muted} strokeWidth={1.75} />
      {isWon ? null : (
        <View style={[styles.lock, { backgroundColor: colors.track, borderColor: colors.bg }]}>
          <Lock size={11} color={colors.muted} strokeWidth={2.5} />
        </View>
      )}
    </View>
  );
}

/** Every medal, the ones already won first. */
export function Medals({ wonIds }: { wonIds: string[] }) {
  const isWon = (id: string) => wonIds.includes(id);
  const sorted = [...medals].sort((a, b) => Number(isWon(b.id)) - Number(isWon(a.id)));
  return (
    <View style={styles.root} testID="profile-medals">
      <Text variant="headline" accessibilityRole="header">
        {t.medalsWon(wonIds.length, medals.length)}
      </Text>
      <View style={styles.grid}>
        {sorted.map(({ id, name, requirement }) => (
          <View
            key={id}
            accessible
            accessibilityLabel={`${name}, ${isWon(id) ? t.won : t.locked}. ${requirement}`}
            style={styles.medal}
          >
            <MedalArt id={id} isWon={isWon(id)} />
            <Text
              variant="headline"
              align="center"
              color={isWon(id) ? 'ink' : 'muted'}
              style={styles.name}
            >
              {name}
            </Text>
            <Text variant="callout" color="muted" align="center">
              {requirement}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  lock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  root: { gap: space.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.xxl },
  medal: { width: '33.33%', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs },
  name: { fontSize: 14, lineHeight: 18, marginTop: space.xs },
});
