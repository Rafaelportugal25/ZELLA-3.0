import { Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { DeviceList } from '@/components/feature/DeviceList';
import { Button, Card, RingGauge, Screen, Text } from '@/components/ui';
import { useHealth } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useDuePaywall } from '@/hooks/use-paywall';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { recoveryBand } from '@/lib/day';
import { space, useTheme } from '@/theme';

const t = copy.devicesPage;
const TRIGGERS = ['first_recovery'] as const;

export default function DevicesScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/plan');
  const { colors } = useTheme();
  const isReal = useIsReal();
  const today = useHealth(1).data?.at(-1);
  // The recovery below is what the trigger is about.
  useDuePaywall(TRIGGERS, today !== undefined);
  return (
    <Screen name="devices" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Text color="muted">{t.text}</Text>
      {today ? (
        <Card style={styles.recovery} testID="devices-recovery">
          <RingGauge
            value={today.recovery}
            accessibilityLabel={`${t.recovery}: ${today.recovery}%`}
          />
          <View style={styles.text}>
            <Text variant="label" color="subtle">
              {t.recovery}
            </Text>
            <Text variant="headline" accessibilityRole="header">
              {copy.day.bands[recoveryBand(today.recovery)]}
            </Text>
            <Button
              size="sm"
              variant="secondary"
              label={t.seePlan}
              testID="devices-plan"
              onPress={() => router.navigate('/plan')}
            />
          </View>
        </Card>
      ) : null}
      <DeviceList />
      <View style={styles.note}>
        <Lock size={14} color={colors.muted} strokeWidth={2} />
        <Text variant="callout" color="muted" style={styles.flex}>
          {t.privacy} {isReal ? t.soon : t.demo}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { gap: space.lg },
  recovery: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  text: { flex: 1, gap: space.sm, alignItems: 'flex-start' },
  note: { flexDirection: 'row', gap: space.sm },
});
