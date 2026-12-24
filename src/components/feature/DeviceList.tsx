import {
  Activity,
  CircleDot,
  HeartPulse,
  Smartphone,
  Watch,
  type LucideIcon,
} from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { Button, Card, ProgressBar, Skeleton, Text, useToast } from '@/components/ui';
import { FEATURE_STRAVA_IMPORT } from '@/config/flags';
import { useConnectDevice, useDevices, useDisconnectDevice } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { timeAgo } from '@/lib/dates';
import { radius, space, useTheme } from '@/theme';
import type { DeviceId } from '@/types/models';

import { LoadError } from './LoadError';

const t = copy.devices;

// Generic icons on purpose: brand logos are not ours to use.
const icons: Record<DeviceId, LucideIcon> = {
  apple_health: HeartPulse,
  health_connect: Smartphone,
  garmin: Watch,
  whoop: Activity,
  oura: CircleDot,
};

/** Each phone only has its own health store. The browser shows both. */
const isAvailable = (id: DeviceId) =>
  !(id === 'apple_health' && Platform.OS === 'android') &&
  !(id === 'health_connect' && Platform.OS === 'ios');

export function DeviceList() {
  const devices = useDevices();
  const { progress, connect } = useConnectDevice();
  const { mutate: disconnect } = useDisconnectDevice();
  const { showToast } = useToast();

  if (devices.isError) return <LoadError onRetry={() => devices.refetch()} />;
  if (!devices.data) {
    return (
      <View style={styles.list}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} height={74} round={radius.lg} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.list}>
      {devices.data
        .filter((d) => isAvailable(d.id))
        .map(({ id, status: saved, lastSync }) => {
          const status = progress[id] ?? saved;
          const busy = status === 'connecting' || status === 'importing';
          return (
            <Row
              key={id}
              icon={icons[id]}
              name={t.names[id]}
              status={
                status === 'connected' && lastSync ? t.synced(timeAgo(lastSync)) : t.status[status]
              }
              testID={`device-${id}`}
              progress={
                busy ? (
                  <ProgressBar
                    label={t.status[status]}
                    value={status === 'importing' ? 1 : 0.25}
                    durationMs={status === 'importing' ? 2100 : 1000}
                  />
                ) : null
              }
            >
              {busy ? null : status === 'connected' ? (
                <Button
                  size="sm"
                  style={styles.button}
                  variant="ghost"
                  label={t.disconnect}
                  testID={`disconnect-${id}`}
                  onPress={() => disconnect(id)}
                />
              ) : (
                <Button
                  size="sm"
                  style={styles.button}
                  variant="secondary"
                  label={t.connect}
                  testID={`connect-${id}`}
                  onPress={() => connect(id).catch(() => showToast(copy.common.error, 'error'))}
                />
              )}
            </Row>
          );
        })}
      {FEATURE_STRAVA_IMPORT ? null : (
        <Row icon={Activity} name={t.names.strava} status={t.status.soon} testID="device-strava" />
      )}
    </View>
  );
}

function Row({
  icon: Icon,
  name,
  status,
  testID,
  progress,
  children,
}: {
  icon: LucideIcon;
  name: string;
  status: string;
  testID: string;
  progress?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <Card style={styles.row} testID={testID}>
      <View style={[styles.icon, { backgroundColor: colors.track }]}>
        <Icon size={20} color={colors.ink} strokeWidth={1.75} />
      </View>
      <View style={styles.text}>
        <Text variant="headline">{name}</Text>
        <Text variant="callout" color="muted" accessibilityLiveRegion="polite">
          {status}
        </Text>
        {progress ? <View style={styles.progress}>{progress}</View> : null}
      </View>
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 74 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  progress: { marginTop: space.xs },
  button: { alignSelf: 'center' },
});
