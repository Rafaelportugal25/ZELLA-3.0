import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { space, useTheme } from '@/theme';

interface MenuRowProps {
  icon: LucideIcon;
  title: string;
  text: string;
  testID: string;
  onPress: () => void;
}

/** One choice of a "…" menu. */
export function MenuRow({ icon: Icon, title, text, testID, onPress }: MenuRowProps) {
  const { colors } = useTheme();
  return (
    <Card
      onPress={onPress}
      testID={testID}
      accessibilityLabel={`${title}. ${text}`}
      style={styles.row}
    >
      <Icon size={22} color={colors.ink} strokeWidth={1.75} />
      <View style={styles.text}>
        <Text variant="headline">{title}</Text>
        <Text variant="callout" color="muted">
          {text}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: 2 },
});
