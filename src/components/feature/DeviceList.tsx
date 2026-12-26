import {
  Activity,
  CircleDot,
  HeartPulse,
  Smartphone,
  Watch,
  type LucideIcon,
} from 'lucide-react-native';
import { Platform, StyleSheet, View } from 'react-native';

import { BrandMark, Button, Card, ProgressBar, Skeleton, Text, useToast } from '@/components/ui';
import { FEATURE_STRAVA_IMPORT } from '@/config/flags';
import { useConnectDevice, useDevices, useDisconnectDevice } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { timeAgo } from '@/lib/dates';
import { isServiceError } from '@/services';
import { radius, space, useTheme } from '@/theme';
import type { DeviceId } from '@/types/models';

import { useConfirm } from './create/use-leave-guard';
import { LoadError } from './LoadError';

const t = copy.devices;

/** The ones with a public mark show it; the others, an icon of what they are. */
const brands: Partial<Record<DeviceId | 'strava', 'apple' | 'garmin' | 'strava'>> = {
  apple_health: 'apple',
  garmin: 'garmin',
  strava: 'strava',
};
const icons: Record<DeviceId, LucideIcon> = {
  apple_health: HeartPulse,
  health_connect: Smartphone,
  garmin: Watch,
  whoop: Activity,
  oura: CircleDot,
};

const isPhoneStore = (id: DeviceId) => id === 'apple_health' || id === 'health_connect';
/** Each phone only has its own health store. The browser shows both, and where they are. */
const isAvailable = (id: DeviceId) =>
  !(id === 'apple_health' && Platform.OS === 'android') &&
  !(id === 'health_connect' && Platform.OS === 'ios');

/** `isFirstRun`: only the store of the phone. The makers send the person away, and back to Dispositivos. */
export function DeviceList({ isFirstRun = false }: { isFirstRun?: boolean }) {
  const devices = useDevices();
  const { progress, connect } = useConnectDevice();
  const { mutate: disconnect } = useDisconnectDevice();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const isReal = useIsReal();
  const isShort = isFirstRun && isReal;
  // Their terms do not let ZELLA use the data, so a real account is promised nothing.
  const hasStrava = !FEATURE_STRAVA_IMPORT && !isReal;

  const start = (id: DeviceId) =>
    void connect(id).catch((error: unknown) =>
      showToast(
        isServiceError(error, 'not_allowed')
          ? id === 'health_connect'
            ? t.refusedAndroid
            : t.refused
          : errorText(error),
        'error',
      ),
    );
  /** The demo reads nothing of anybody, so it has nothing to ask. */
  const ask = (id: DeviceId) => {
    if (!isReal) return start(id);
    confirm({
      title: t.consent.title(t.names[id]),
      text: `${t.consent.text[isPhoneStore(id) ? 'phone' : 'maker']} ${t.consent.private}`,
      action: t.consent.allow,
      cancel: t.consent.keep,
      isSafe: true,
      onConfirm: () => start(id),
    });
  };
  const leave = (id: DeviceId) => {
    if (!isReal) return disconnect(id);
    confirm({
      title: t.disconnectTitle(t.names[id]),
      text: t.disconnectText,
      action: t.disconnect,
      cancel: t.keep,
      onConfirm: () => disconnect(id, { onError: (error) => showToast(errorText(error), 'error') }),
    });
  };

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
        .filter((d) => isAvailable(d.id) && !(isShort && !isPhoneStore(d.id)))
        .map(({ id, status: saved, lastSync }) => {
          const status = progress[id] ?? saved;
          const busy = status === 'connecting' || status === 'importing';
          const canConnect = status === 'disconnected' || status === 'broken';
          const text =
            isReal && status === 'importing'
              ? t.reading
              : status !== 'connected'
                ? t.status[status]
                : lastSync
                  ? t.synced(timeAgo(lastSync))
                  : isReal
                    ? t.waiting
                    : t.status[status];
          return (
            <Row
              key={id}
              icon={icons[id]}
              // The mark of a company only shows where it really connects.
              brand={canConnect || busy || status === 'connected' ? brands[id] : undefined}
              name={t.names[id]}
              status={text}
              testID={`device-${id}`}
              progress={
                busy ? (
                  <ProgressBar
                    label={text}
                    value={status === 'importing' ? 1 : 0.25}
                    durationMs={status === 'importing' ? 2100 : 1000}
                  />
                ) : null
              }
            >
              {status === 'connected' ? (
                <Button
                  size="sm"
                  style={styles.button}
                  variant="ghost"
                  label={t.disconnect}
                  testID={`disconnect-${id}`}
                  onPress={() => leave(id)}
                />
              ) : canConnect ? (
                <Button
                  size="sm"
                  style={styles.button}
                  variant="secondary"
                  label={t.connect}
                  testID={`connect-${id}`}
                  onPress={() => ask(id)}
                />
              ) : null}
            </Row>
          );
        })}
      {hasStrava ? (
        <Row icon={Activity} name={t.names.strava} status={t.status.soon} testID="device-strava" />
      ) : null}
    </View>
  );
}

function Row({
  icon: Icon,
  brand,
  name,
  status,
  testID,
  progress,
  children,
}: {
  icon: LucideIcon;
  brand?: 'apple' | 'garmin' | 'strava';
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
        {brand ? (
          <BrandMark brand={brand} size={brand === 'garmin' ? 32 : 20} />
        ) : (
          <Icon size={20} color={colors.ink} strokeWidth={1.75} />
        )}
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
