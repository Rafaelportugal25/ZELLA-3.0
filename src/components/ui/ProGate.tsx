import { LinearGradient } from 'expo-linear-gradient';
import { Lock } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ProFeatureId } from '@/config/pro';
import { useProFeature } from '@/hooks/use-paywall';
import { copy } from '@/lib/copy';
import { space, useTheme } from '@/theme';

import { Button } from './Button';
import { ProBadge } from './ProBadge';

interface ProGateProps {
  isPro: boolean;
  /** What the subscription screen talks about. */
  feature: ProFeatureId;
  /** Same layout with sample data. Screen readers never get it. */
  preview: ReactNode;
  children: ReactNode;
}

/** Shows Pro content, or a dimmed sample of it that leads to the subscription. */
export function ProGate({ isPro, feature, preview, children }: ProGateProps) {
  const openPro = useProFeature();
  const { colors } = useTheme();
  if (isPro) return children;
  return (
    <View style={styles.root}>
      <View
        aria-hidden
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.preview}
      >
        <View style={styles.faded}>{preview}</View>
        <LinearGradient
          colors={[`${colors.surface}00`, colors.surface]}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <View style={styles.row}>
        <ProBadge />
        <Button
          size="sm"
          variant="secondary"
          icon={Lock}
          label={copy.pro.cta}
          testID="pro-gate"
          onPress={() => openPro(feature)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  preview: { pointerEvents: 'none' },
  faded: { opacity: 0.35 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
