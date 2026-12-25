import { differenceInCalendarDays } from 'date-fns';
import { Redirect } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Screen, Skeleton, Text, useToast } from '@/components/ui';
import { DEV_UI_ENABLED } from '@/config/flags';
import { DEMO_IDS } from '@/config/routes';
import {
  useAnswerRequest,
  useChallenge,
  useCheckIn,
  useCommunities,
  useCreateActivity,
  useDevices,
  useEvent,
  useHealth,
  useIsPro,
  useMe,
  useNotifications,
  useRanking,
  useRequests,
  useRestoreDemo,
  useSetPro,
  useSimulateRecovery,
  useStories,
  useStreak,
  useThreads,
} from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatDay, formatTime } from '@/lib/dates';
import { formatNumber } from '@/lib/format';
import { space, useTheme } from '@/theme';

const t = copy.demoData;

/** The demo contract (APP.md, 7.2) read live through the hooks, with actions to try persistence. */
export default function DemoData() {
  return DEV_UI_ENABLED ? <DemoDataScreen /> : <Redirect href="/home" />;
}

function DemoDataScreen() {
  const goBack = useGoBack();
  const { showToast } = useToast();
  const isPro = useIsPro();
  const { mutate: checkIn } = useCheckIn();
  const { mutate: answer } = useAnswerRequest();
  const { mutate: setPro } = useSetPro();
  const { mutate: simulateRecovery } = useSimulateRecovery();
  const { mutate: createActivity } = useCreateActivity();
  const { mutate: restore } = useRestoreDemo();
  const rows = useContractRows();

  return (
    <Screen name="dev-data" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Text variant="label" color="subtle">
        {t.contract}
      </Text>
      <Card style={styles.card}>
        {rows.map(([key, value], i) => (
          <Row key={key} id={key} value={value} first={i === 0} />
        ))}
      </Card>
      <Text variant="label" color="subtle">
        {t.actions}
      </Text>
      <View style={styles.actions}>
        <Button
          size="sm"
          variant="secondary"
          label={t.checkin}
          testID="data-checkin"
          onPress={() => checkIn({ id: DEMO_IDS.todayEvent })}
        />
        <Button
          size="sm"
          variant="secondary"
          label={t.accept}
          testID="data-accept"
          onPress={() => answer({ userId: DEMO_IDS.lucas, accept: true })}
        />
        <Button
          size="sm"
          variant="secondary"
          label={t.workout}
          testID="data-workout"
          onPress={() =>
            createActivity({
              input: {
                sport: 'run',
                title: 'Corrida',
                startedAt: new Date().toISOString(),
                durationSec: 3600,
                distanceKm: 11,
                neighborhood: 'Barra da Tijuca',
                source: 'manual',
                visibility: 'public',
              },
            })
          }
        />
        <Button
          size="sm"
          variant="secondary"
          label={t.pro}
          testID="data-pro"
          onPress={() => setPro(!isPro)}
        />
        {([52, 28, null] as const).map((value) => (
          <Button
            key={value}
            size="sm"
            variant="secondary"
            label={t.recovery(value)}
            testID={`data-recovery-${value ?? 'reset'}`}
            onPress={() => simulateRecovery(value)}
          />
        ))}
      </View>
      <Button
        full
        variant="danger"
        label={t.restore}
        testID="data-restore"
        onPress={() => restore(undefined, { onSuccess: () => showToast(t.restored) })}
      />
    </Screen>
  );
}

type RowKey = keyof typeof t.rows;

function useContractRows(): [RowKey, string | undefined][] {
  const me = useMe().data;
  const streak = useStreak().data;
  const today = useHealth(1).data?.[0];
  const goal = useEvent(DEMO_IDS.goalEvent).data;
  const event = useEvent(DEMO_IDS.todayEvent).data;
  const mine = useCommunities({ mine: true }).data;
  const club = useRanking('rj').data?.find((r) => r.community.id === DEMO_IDS.rioHibrido);
  const challenge = useChallenge(DEMO_IDS.challenge).data;
  const requests = useRequests().data;
  const threads = useThreads().data;
  const notifications = useNotifications().data;
  const stories = useStories().data;
  const devices = useDevices().data;

  return [
    ['user', me && me.headline],
    ['tier', me && `${copy.level.tiers[me.tier.tier]} · ${formatNumber(me.xp)} XP`],
    ['plan', me && (me.isPro ? 'Pro' : 'Free')],
    [
      'devices',
      devices &&
        (devices
          .filter((d) => d.status === 'connected')
          .map((d) => d.id)
          .join(', ') ||
          '0'),
    ],
    ['recovery', today && `${today.recovery}%`],
    ['streak', streak === undefined ? undefined : `${streak} dias`],
    [
      'goal',
      goal &&
        `${goal.name} · ${differenceInCalendarDays(new Date(goal.startsAt), new Date())} dias · ${goal.connectionsGoing.length} conexões`,
    ],
    [
      'today',
      event &&
        `${formatDay(event.startsAt)}, ${formatTime(event.startsAt)} · ${event.checkedInAt ? 'check-in feito' : event.isGoing ? 'confirmado' : 'fora'}`,
    ],
    [
      'communities',
      mine && `${mine.length} (founder: ${mine.filter((c) => c.role === 'founder').length})`,
    ],
    [
      'ranking',
      club && `${club.position}º · ${formatNumber(club.pointsPerMember, 2)} pts por membro ativo`,
    ],
    [
      'challenge',
      challenge &&
        `${challenge.title} · ${formatNumber((challenge.myProgress / challenge.goal) * 100)}%`,
    ],
    ['connections', me && formatNumber(me.connectionsCount)],
    ['requests', requests && String(requests.length)],
    ['messages', threads && String(threads.reduce((sum, thread) => sum + thread.unread, 0))],
    ['notifications', notifications && String(notifications.filter((n) => !n.read).length)],
    ['stories', stories && String(stories.filter((s) => !s.seen && !s.isMine).length)],
  ];
}

function Row({ id, value, first }: { id: RowKey; value: string | undefined; first: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { borderTopColor: colors.line, borderTopWidth: first ? 0 : 1 }]}>
      <Text variant="callout" color="muted" style={styles.label}>
        {t.rows[id]}
      </Text>
      {value === undefined ? (
        <Skeleton width={120} height={14} />
      ) : (
        <Text variant="headline" align="right" testID={`data-${id}`} style={styles.value}>
          {value}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  card: { paddingVertical: space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
    minHeight: 48,
    paddingVertical: space.sm,
  },
  label: { flexShrink: 0, maxWidth: 120 },
  value: { flex: 1, fontSize: 14, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
