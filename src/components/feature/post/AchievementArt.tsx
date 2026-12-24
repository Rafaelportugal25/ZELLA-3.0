import { LinearGradient } from 'expo-linear-gradient';
import { Medal } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { gradients, space, ThemeScope, useTheme } from '@/theme';

/** Face of an achievement. The parent gives the rounded box. */
export function AchievementArt({ title }: { title: string }) {
  return (
    <View style={styles.root}>
      <LinearGradient
        colors={gradients.achievement}
        locations={[0, 0.62, 1]}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <MedalMark />
        <View style={styles.text}>
          <Text variant="overline">{copy.post.achievement}</Text>
          <Text variant="h1" style={styles.title}>
            {title}
          </Text>
        </View>
      </ThemeScope>
    </View>
  );
}

function MedalMark() {
  const { colors } = useTheme();
  return (
    <View style={[styles.medal, { backgroundColor: colors.volt }]}>
      <Medal size={28} color={colors.voltInk} strokeWidth={1.75} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { minHeight: 168, padding: space.lg, justifyContent: 'space-between' },
  text: { gap: space.xs, marginTop: space.xl },
  title: { fontSize: 24, lineHeight: 29 },
  medal: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignSelf: 'flex-end',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
