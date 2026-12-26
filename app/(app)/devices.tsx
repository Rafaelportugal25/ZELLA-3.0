import { Lock } from 'lucide-react-native';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { DeviceList } from '@/components/feature/DeviceList';
import { Button, Card, RingGauge, Screen, Text, useToast } from '@/components/ui';
import { useFinishDevice, useHealth } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useDuePaywall } from '@/hooks/use-paywall';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { recoveryBand } from '@/lib/day';
import { space, useTheme } from '@/theme';

const t = copy.devicesPage;
const TRIGGERS = ['first_recovery'] as const;

/** The maker sent the person back here, with a code to spend or without the permission. */
function useMakerAnswer() {
  const router = useAppRouter();
  const { showToast } = useToast();
  const { mutate: finish } = useFinishDevice();
  const isReal = useIsReal();
  const params = useLocalSearchParams<{
    watch_code?: string;
    watch_state?: string;
    watch_error?: string;
  }>();
  const { watch_code: code, watch_state: state, watch_error: failed } = params;
  const answer = useEffectEvent(() => {
    // The code works once: the address must not keep it.
    router.setParams({ watch_code: undefined, watch_state: undefined, watch_error: undefined });
    if (!code || !state) return showToast(copy.devices.refused, 'error');
    finish(
      { code, state },
      {
        onSuccess: (id) => showToast(copy.devices.connected(copy.devices.names[id])),
        onError: (error) => showToast(errorText(error), 'error'),
      },
    );
  });
  useEffect(() => {
    if (isReal && (failed || (code && state))) answer();
  }, [isReal, code, state, failed]);
}

export default function DevicesScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/plan');
  const { colors } = useTheme();
  const isReal = useIsReal();
  const today = useHealth(1).data?.at(-1);
  const recovery = today?.recovery;
  // The recovery below is what the trigger is about.
  useDuePaywall(TRIGGERS, today?.recovery !== undefined);
  useMakerAnswer();
  return (
    <Screen name="devices" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Text color="muted">{t.text}</Text>
      {today && recovery !== undefined ? (
        <Card style={styles.recovery} testID="devices-recovery">
          <RingGauge value={recovery} accessibilityLabel={`${t.recovery}: ${recovery}%`} />
          <View style={styles.text}>
            <Text variant="label" color="subtle">
              {t.recovery}
            </Text>
            <Text variant="headline" accessibilityRole="header">
              {copy.day.bands[recoveryBand(recovery)]}
            </Text>
            {today.isEstimated ? (
              <Text variant="callout" color="muted">
                {copy.plan.recovery.estimated}
              </Text>
            ) : null}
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
          {[t.privacy, !isReal ? t.demo : t.advice, isReal && Platform.OS === 'web' ? t.web : null]
            .filter(Boolean)
            .join(' ')}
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
