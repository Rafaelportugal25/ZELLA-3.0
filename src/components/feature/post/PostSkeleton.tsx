import { StyleSheet, View } from 'react-native';

import { Card, Skeleton } from '@/components/ui';
import { radius, space } from '@/theme';

export function PostSkeleton() {
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Skeleton width={44} height={44} round={radius.pill} />
        <View style={styles.lines}>
          <Skeleton width="55%" height={14} />
          <Skeleton width="35%" height={11} />
        </View>
      </View>
      <Skeleton height={176} round={radius.inner} />
      <Skeleton width="70%" height={22} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  lines: { flex: 1, gap: space.sm },
});
