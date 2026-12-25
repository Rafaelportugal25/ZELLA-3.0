import { useLocalSearchParams } from 'expo-router';
import { ScanLine } from 'lucide-react-native';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { Button, QrCode, Screen, Skeleton, Text, TextField, useSheet } from '@/components/ui';
import { useCheckIn, useCheckInCode } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { appUrl } from '@/lib/app-url';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import type { EventView } from '@/services';
import { radius, space, useTheme } from '@/theme';

import { whenText } from './EventCards';
import { CAN_SCAN, QrScanner } from './QrScanner';

const t = copy.checkIn;
const DIGITS = 6;

/** The code inside what the camera read: the link of the check-in, with it at the end. */
const codeIn = (data: string) => /[?&]code=([^&#]+)/.exec(data)?.[1];

/** The server says yes or no; until then nothing here celebrates. */
function useEnterWith(eventId: string) {
  const { mutateAsync: checkIn, isPending } = useCheckIn();
  const [problem, setProblem] = useState<string>();
  const enter = async (code: string) => {
    setProblem(undefined);
    try {
      const result = await checkIn({ id: eventId, proof: { code } });
      if (result.status === 'done') return haptic.success();
      setProblem(t.real.problems[result.status]);
    } catch (error) {
      setProblem(errorText(error));
    }
    haptic.error();
  };
  return { enter, problem, isPending, clear: () => setProblem(undefined) };
}

function Frame({ event, children }: { event: EventView; children: React.ReactNode }) {
  const goBack = useGoBack(`/event/${event.id}`);
  return (
    <Screen
      name="event-checkin"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      <View style={styles.heading}>
        <Text variant="headline" accessibilityRole="header" align="center">
          {event.name}
        </Text>
        <Text color="muted" align="center">
          {whenText(event)}
        </Text>
      </View>
      {children}
    </Screen>
  );
}

/** For who goes: reads the code of the door, or types it. */
export function EnterEvent({ event }: { event: EventView }) {
  const { code: fromLink } = useLocalSearchParams<{ code?: string }>();
  const { openSheet, closeSheet } = useSheet();
  const { enter, problem, isPending, clear } = useEnterWith(event.id);
  const [digits, setDigits] = useState('');

  const onLink = useEffectEvent((code: string) => void enter(code));
  useEffect(() => {
    if (fromLink) onLink(fromLink);
  }, [fromLink]);

  const wasRead = useRef(false);
  const scan = () => {
    wasRead.current = false;
    openSheet(
      <QrScanner
        onRead={(data) => {
          const code = codeIn(data);
          if (!code || wasRead.current) return;
          wasRead.current = true;
          closeSheet();
          void enter(code);
        }}
      />,
      { title: t.real.scan },
    );
  };
  return (
    <Frame event={event}>
      <Text align="center">{CAN_SCAN ? t.real.how : t.real.howWeb}</Text>
      {CAN_SCAN ? (
        <Button
          variant="primary"
          full
          size="lg"
          icon={ScanLine}
          label={t.real.scan}
          testID="checkin-scan"
          onPress={scan}
        />
      ) : null}
      <TextField
        label={t.real.digits}
        value={digits}
        error={problem}
        keyboardType="number-pad"
        maxLength={DIGITS}
        testID="checkin-digits"
        onChangeText={(text) => {
          clear();
          setDigits(text.replace(/\D/g, ''));
        }}
      />
      <Button
        variant={CAN_SCAN ? 'secondary' : 'primary'}
        full
        size="lg"
        label={t.confirm}
        disabled={digits.length < DIGITS}
        loading={isPending}
        testID="checkin-confirm"
        onPress={() => void enter(digits)}
      />
    </Frame>
  );
}

/** For who runs the event: what to show at the door. */
export function Door({ event }: { event: EventView }) {
  const { colors } = useTheme();
  const code = useCheckInCode(event.id);
  const { enter, problem, isPending } = useEnterWith(event.id);
  return (
    <Frame event={event}>
      {code.data ? (
        <>
          <View style={[styles.ring, { borderColor: colors.blue }]}>
            <QrCode
              size={240}
              data={appUrl(`/event/${event.id}/checkin?code=${code.data.token}`)}
              accessibilityLabel={t.real.qr}
            />
          </View>
          <View style={styles.heading}>
            <Text align="center" color="muted">
              {t.real.door}
            </Text>
            <Text
              variant="metricXl"
              align="center"
              testID="checkin-code"
              accessibilityLabel={code.data.digits.split('').join(' ')}
            >
              {`${code.data.digits.slice(0, 3)} ${code.data.digits.slice(3)}`}
            </Text>
          </View>
        </>
      ) : code.isError ? (
        <LoadError onRetry={() => code.refetch()} />
      ) : (
        <Skeleton height={300} round={radius.lg} />
      )}
      {event.checkedInAt || !code.data ? null : (
        <Button
          full
          label={t.real.mine}
          loading={isPending}
          testID="checkin-mine"
          onPress={() => void enter(code.data.token)}
        />
      )}
      {problem ? (
        <Text align="center" color="danger" accessibilityLiveRegion="polite">
          {problem}
        </Text>
      ) : null}
    </Frame>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, justifyContent: 'center' },
  heading: { gap: space.xs },
  ring: { padding: space.sm, borderWidth: 2, borderRadius: radius.xl, alignSelf: 'center' },
});
