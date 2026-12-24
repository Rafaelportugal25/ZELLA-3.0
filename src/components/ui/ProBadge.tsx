import { StyleSheet, View } from 'react-native';

import { copy } from '@/lib/copy';
import { fonts, radius, space, useTheme } from '@/theme';

import { Text } from './Text';

export function ProBadge() {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: colors.brandFill }]}>
      <Text variant="caption" color="onFill" style={styles.text}>
        {copy.pro.badge}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  text: { fontFamily: fonts.bold },
});
