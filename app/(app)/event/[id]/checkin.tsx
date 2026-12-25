import { isSameDay } from 'date-fns';
import { useLocalSearchParams } from 'expo-router';
import { Check, MapPin } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { usePublish } from '@/components/feature/create/use-publish';
import { whenText } from '@/components/feature/event/EventCards';
import { Door, EnterEvent } from '@/components/feature/event/RealCheckIn';
import { LoadError } from '@/components/feature/LoadError';
import {
  Button,
  Card,
  Confetti,
  EmptyState,
  QrCode,
  Screen,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import { useCheckIn, useCommunities, useEvent, useShareCheckIn } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import { goingText , isDoorOpen } from '@/lib/events';
import { haptic } from '@/lib/haptics';
import { POINTS_PER_CHECKIN, XP } from '@/lib/scoring';
import { isServiceError, type EventView } from '@/services';
import { radius, space, useTheme } from '@/theme';

const t = copy.checkIn;
/** Demo: time the simulated location takes. */
const LOCATING_MS = 1200;

/** Demo: the day of the event, and the hours after midnight of one that is still on. */
const isDay = ({ startsAt, endsAt }: EventView) =>
  isSameDay(new Date(startsAt), new Date()) ||
  (endsAt !== undefined && new Date(startsAt) < new Date() && new Date() < new Date(endsAt));

export default function EventCheckinScreen() {
  const router = useAppRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const goBack = useGoBack(`/event/${id}`);
  const event = useEvent(id);
  const isReal = useIsReal();
  const isOpen = isReal ? isDoorOpen : isDay;
  if (event.data && isOpen(event.data, new Date())) {
    // Who runs the event keeps showing the code after entering too.
    if (isReal && event.data.canManage) return <Door event={event.data} />;
    if (event.data.checkedInAt) return <Success event={event.data} />;
    return isReal ? <EnterEvent event={event.data} /> : <Confirm event={event.data} />;
  }
  const missing = isServiceError(event.error, 'not_found');
  return (
    <Screen
      name="event-checkin"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      {event.data ? (
        <EmptyState
          title={t.notToday.title}
          text={isReal ? t.notOpen : t.notToday.text(formatDay(event.data.startsAt))}
          cta={{ label: t.notToday.cta, onPress: goBack }}
        />
      ) : missing ? (
        <EmptyState
          {...copy.event.notFound}
          cta={{ label: copy.agenda.empty.cta, onPress: () => router.navigate('/events') }}
        />
      ) : event.isError ? (
        <LoadError onRetry={() => event.refetch()} />
      ) : (
        <Skeleton height={300} round={radius.lg} />
      )}
    </Screen>
  );
}

/** Demo only: nothing here leaves the phone. */
function Confirm({ event }: { event: EventView }) {
  const goBack = useGoBack(`/event/${event.id}`);
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutateAsync: checkIn } = useCheckIn();
  const [locating, setLocating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const confirm = () => {
    setLocating(true);
    timer.current = setTimeout(() => {
      checkIn({ id: event.id }).then(
        () => haptic.success(),
        () => {
          setLocating(false);
          showToast(copy.common.error, 'error');
        },
      );
    }, LOCATING_MS);
  };
  return (
    <Screen
      name="event-checkin"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
      footer={
        <Button
          variant="primary"
          full
          size="lg"
          label={t.confirm}
          loading={locating}
          testID="checkin-confirm"
          onPress={confirm}
        />
      }
    >
      <View style={styles.heading}>
        <Text variant="headline" accessibilityRole="header" align="center">
          {event.name}
        </Text>
        <Text color="muted" align="center">
          {whenText(event)}
        </Text>
      </View>
      <View style={[styles.ring, { borderColor: colors.blue }]}>
        <QrCode data={`zella:${event.id}`} accessibilityLabel={t.code} />
      </View>
      <Text align="center" color="muted">
        {t.show}
      </Text>
      <Card style={styles.place}>
        <MapPin size={20} color={colors.blueText} strokeWidth={1.75} />
        <Text variant="headline" style={styles.small} accessibilityLiveRegion="polite">
          {locating ? t.locating : t.place(event.venue)}
        </Text>
      </Card>
    </Screen>
  );
}

function Success({ event }: { event: EventView }) {
  const { colors } = useTheme();
  const goBack = useGoBack(`/event/${event.id}`);
  const publish = usePublish();
  const { mutateAsync: share, isPending } = useShareCheckIn();
  const communities = useCommunities({ mine: true }).data?.length ?? 0;
  return (
    <Screen
      name="event-checkin"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
      footer={
        <View style={styles.actions}>
          {event.isCheckInShared ? null : (
            <Button
              variant="primary"
              full
              size="lg"
              label={t.share}
              loading={isPending}
              testID="checkin-share"
              onPress={() => void publish(() => share(event.id), t.shared)}
            />
          )}
          <Button full variant="ghost" label={t.back} testID="checkin-back" onPress={goBack} />
        </View>
      }
    >
      <View style={styles.success} testID="checkin-success">
        <View>
          <Animated.View
            entering={ZoomIn.springify().damping(12)}
            style={[styles.badge, { backgroundColor: colors.blue }]}
          >
            <Check size={56} color={colors.onBlue} strokeWidth={3} />
          </Animated.View>
          <Confetti />
        </View>
        <View style={styles.heading}>
          <Text variant="title" align="center">
            {t.success}
          </Text>
          <Text color="muted" align="center">
            {event.name}
          </Text>
        </View>
        <Card style={styles.reward}>
          {communities > 0 ? (
            <Text variant="headline" align="center">
              {t.points(POINTS_PER_CHECKIN, communities)}
            </Text>
          ) : null}
          <Text variant="headline" color="blueText" align="center">
            {t.xp(XP.checkin)}
          </Text>
        </Card>
        {event.connectionsGoing.length > 0 ? (
          <Text align="center" color="muted">
            {t.with(goingText(event.connectionsGoing))}
          </Text>
        ) : null}
        {event.isCheckInShared ? null : <Text align="center">{t.suggestion}</Text>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ring: { padding: space.sm, borderWidth: 2, borderRadius: radius.xl },
  page: { gap: space.xl, justifyContent: 'center' },
  heading: { gap: space.xs },
  small: { flex: 1, fontSize: 14, lineHeight: 20 },
  place: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  success: { alignItems: 'center', gap: space.xl },
  badge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reward: { alignSelf: 'stretch', gap: space.xs },
  actions: { gap: space.sm },
});
