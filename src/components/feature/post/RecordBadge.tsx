import { Trophy } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { copy } from '@/lib/copy';
import { fonts, radius, space, useTheme } from '@/theme';

/** Volt seal of a personal record. */
export function RecordBadge({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: colors.blue }]}>
      <Trophy size={12} color={colors.onBlue} strokeWidth={2.5} />
      <Text variant="callout" color="onBlue" style={styles.text}>
        {copy.post.record(label)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space.xs,
    minHeight: 28,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  text: { fontFamily: fonts.semibold },
});
