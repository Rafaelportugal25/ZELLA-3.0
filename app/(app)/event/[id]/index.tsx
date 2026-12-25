import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import {
  Bookmark,
  CalendarX2,
  BookmarkCheck,
  CalendarCheck,
  Share2,
  Target,
} from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useConfirm } from '@/components/feature/create/use-leave-guard';
import { PhotoTag, whenText } from '@/components/feature/event/EventCards';
import {
  Bullets,
  Course,
  Lots,
  Section,
  sportTags,
  WhenAndWhere,
  WhoGoes,
} from '@/components/feature/event/EventDetails';
import { EventPhoto } from '@/components/feature/event/EventPhoto';
import { SafetyButton } from '@/components/feature/safety/SafetyButton';
import { LoadError } from '@/components/feature/LoadError';
import { useShareSheet } from '@/components/feature/messages/ShareSheet';
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Screen,
  Skeleton,
  Text,
  useSheet,
  useToast,
} from '@/components/ui';
import {
  useCommunities,
  useEvent,
  useMe,
  useRegister,
  useCancelEvent,
  useSaveEvent,
  useSetGoing,
  useUpdateProfile,
} from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { useDuePaywall } from '@/hooks/use-paywall';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { eventStep, isDoorOpen, openLot, priceText } from '@/lib/events';
import { haptic } from '@/lib/haptics';
import { isServiceError, type EventView } from '@/services';
import { gradients, layout, radius, space, ThemeScope, useTheme, scrimStops } from '@/theme';

const t = copy.event;
const TRIGGERS = ['goal_race'] as const;

export default function EventScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/events');
  const { id } = useLocalSearchParams<{ id: string }>();
  const event = useEvent(id);
  if (event.data) return <Event event={event.data} />;
  return (
    <Screen name="event" header={{ title: t.title, onBack: goBack }} contentStyle={styles.loading}>
      {isServiceError(event.error, 'not_found') ? (
        <EmptyState
          {...t.notFound}
          cta={{ label: copy.agenda.empty.cta, onPress: () => router.navigate('/events') }}
        />
      ) : event.isError ? (
        <LoadError onRetry={() => event.refetch()} />
      ) : (
        <>
          <Skeleton height={320} round={radius.xl} />
          <Skeleton height={36} width="80%" />
          <Skeleton height={260} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

function Event({ event }: { event: EventView }) {
  const goBack = useGoBack('/events');
  const { showToast } = useToast();
  const openShare = useShareSheet();
  const { mutate: save } = useSaveEvent();
  const [picked, setPicked] = useState<string | null>(null);
  const lotId = event.registeredLotId ?? picked ?? openLot(event).id;
  const failed = (error: unknown) => showToast(errorText(error), 'error');

  const shareEvent = () =>
    openShare({
      attachment: { kind: 'event', id: event.id },
      text: t.shareText(event.name, whenText(event), event.venue),
      path: `/event/${event.id}`,
    });

  return (
    <Screen
      name="event"
      header={{
        onPhoto: true,
        onBack: goBack,
        actions: (
          <>
            <IconButton
              variant="onPhoto"
              icon={event.isSaved ? BookmarkCheck : Bookmark}
              label={event.isSaved ? t.unsave : t.save}
              testID="event-save"
              onPress={() => {
                haptic.light();
                save({ id: event.id, on: !event.isSaved }, { onError: failed });
              }}
            />
            <IconButton
              variant="onPhoto"
              icon={Share2}
              label={t.share}
              testID="event-share"
              onPress={shareEvent}
            />
            <EventMenu event={event} />
          </>
        ),
      }}
      contentStyle={styles.page}
      footer={<Footer event={event} lotId={lotId} />}
    >
      <Hero event={event} />
      <Status event={event} />
      <WhenAndWhere event={event} />
      <RaceGoal event={event} />
      <WhoGoes event={event} />
      <Lots event={event} value={lotId} onChange={setPicked} />
      <Section title={t.about}>
        <Text>{event.description}</Text>
      </Section>
      <Course event={event} />
      <Bullets title={t.kit} items={event.kit} />
      <Bullets title={t.rules} items={event.rules} />
    </Screen>
  );
}

function EventMenu({ event }: { event: EventView }) {
  const isReal = useIsReal();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: cancel } = useCancelEvent();
  const goBack = useGoBack('/events');
  const m = t.cancelEvent;
  if (!event.canManage) return <SafetyButton onPhoto target="event" id={event.id} />;
  if (!isReal || eventStep(event, new Date(), isReal) === 'over') return null;
  return (
    <SafetyButton
      onPhoto
      isOthers={false}
      target="event"
      id={event.id}
      rows={[
        {
          id: 'cancel-event',
          icon: CalendarX2,
          title: m.title,
          text: m.text,
          onPress: () =>
            confirm({
              title: m.ask,
              text: m.warning,
              action: m.action,
              cancel: m.keep,
              onConfirm: () =>
                void cancel(event.id).then(
                  () => {
                    goBack();
                    showToast(m.done);
                  },
                  (error) => showToast(errorText(error), 'error'),
                ),
            }),
        },
      ]}
    />
  );
}

/** Makes the race the goal of the plan. Paid events are races; free ones are group workouts. */
function RaceGoal({ event }: { event: EventView }) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const me = useMe().data;
  const { mutateAsync: update, isPending } = useUpdateProfile();
  const isGoal = me?.goal?.kind === 'race' && me.goal.eventId === event.id;
  useDuePaywall(TRIGGERS, isGoal);
  if (!me || openLot(event).price === 0 || eventStep(event, new Date()) === 'over') return null;
  const setGoal = () =>
    update({ goal: { kind: 'race', eventId: event.id } }).then(
      () => {
        haptic.success();
        showToast(t.goalToast);
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <Card style={styles.status} testID="event-goal">
      <Target size={24} color={colors.blueText} strokeWidth={1.75} />
      <View style={styles.goal}>
        <Text variant="headline">{isGoal ? t.isGoal : t.setGoal}</Text>
        <Text variant="callout" color="muted">
          {isGoal ? t.isGoalText : t.goalText}
        </Text>
        {isGoal ? null : (
          <Button
            size="sm"
            variant="secondary"
            label={t.setGoalCta}
            accessibilityLabel={t.setGoal}
            loading={isPending}
            testID="event-set-goal"
            onPress={() => void setGoal()}
          />
        )}
      </View>
    </Card>
  );
}

/** The picture goes under the header, up to the top of the screen. */
function Hero({ event }: { event: EventView }) {
  return (
    <View style={styles.hero}>
      <EventPhoto event={event} />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={scrimStops}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <View style={styles.tags}>
          {sportTags(event).map((label, i) => (
            <PhotoTag key={label} label={label} isMain={i === 0} />
          ))}
        </View>
        <Text variant="display" accessibilityRole="header" testID="event-name">
          {event.name}
        </Text>
      </ThemeScope>
    </View>
  );
}

/** What the person already did about the event, and how to undo it. */
function Status({ event }: { event: EventView }) {
  const { colors } = useTheme();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const { mutateAsync: setGoing } = useSetGoing();
  const communities = useCommunities({ mine: true });
  if (!event.isGoing) return null;
  const lot = event.lots.find(({ id }) => id === event.registeredLotId);
  const isFree = openLot(event).price === 0;
  const { title, text } = event.checkedInAt
    ? communities.data?.length === 0
      ? t.status.doneAlone
      : t.status.done
    : lot
      ? t.status.registered(lot.name)
      : isFree
        ? t.status.free
        : t.status.going;
  const cancel = () =>
    confirm({
      title: t.cancelTitle,
      text: t.cancelText,
      action: t.cancel,
      cancel: t.keep,
      onConfirm: () => {
        setGoing({ id: event.id, on: false }).then(
          () => showToast(t.cancelled),
          (error: unknown) => showToast(errorText(error), 'error'),
        );
      },
    });
  return (
    <Card style={styles.status} testID="event-status">
      <CalendarCheck size={24} color={colors.blueText} strokeWidth={1.75} />
      <View style={styles.flex}>
        <Text variant="headline">{title}</Text>
        <Text variant="callout" color="muted">
          {text}
        </Text>
      </View>
      {event.checkedInAt ? null : (
        <Button size="sm" variant="ghost" label={t.cancel} testID="event-cancel" onPress={cancel} />
      )}
    </Card>
  );
}

function Footer({ event, lotId }: { event: EventView; lotId: string }) {
  const router = useAppRouter();
  const { openSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: setGoing, isPending } = useSetGoing();
  const lot = event.lots.find(({ id }) => id === lotId) ?? openLot(event);
  const isReal = useIsReal();
  const step = eventStep(event, new Date(), isReal);
  // The door opens for who runs the event, whether or not they are going.
  const runsToday = isReal && event.canManage && isDoorOpen(event, new Date());

  const go = () => {
    haptic.success();
    setGoing({ id: event.id, on: true }).then(
      () => showToast(t.goToast),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  };
  const button = runsToday ? (
    <Button
      variant="primary"
      size="lg"
      label={t.door}
      testID="event-door"
      onPress={() => router.push(`/event/${event.id}/checkin`)}
    />
  ) : step === 'going' ? (
    <Button
      variant="primary"
      size="lg"
      label={t.go}
      loading={isPending}
      testID="event-go"
      onPress={go}
    />
  ) : step === 'register' ? (
    <Button
      variant="primary"
      size="lg"
      label={t.register}
      testID="event-register"
      onPress={() =>
        openSheet(<Registration eventId={event.id} lotId={lot.id} />, { title: t.sheet.title })
      }
    />
  ) : step === 'checkin' ? (
    <Button
      variant="primary"
      size="lg"
      label={t.checkIn}
      testID="event-checkin"
      onPress={() => router.push(`/event/${event.id}/checkin`)}
    />
  ) : (
    <Text
      variant="headline"
      color={step === 'over' ? 'muted' : 'blueText'}
      testID="event-state"
      style={styles.state}
    >
      {step === 'over'
        ? t.over
        : step === 'done'
          ? t.done
          : event.registeredLotId
            ? t.registered
            : t.confirmed}
    </Text>
  );
  return (
    <View style={styles.footer}>
      <View style={styles.flex}>
        <Text variant="callout" color="muted">
          {lot.price === 0 ? t.priceLabel : t.lotLabel(lot.name)}
        </Text>
        <Text variant="metric" numberOfLines={1} testID="event-price">
          {priceText(lot.price)}
        </Text>
      </View>
      {button}
    </View>
  );
}

function Registration({ eventId, lotId }: { eventId: string; lotId: string }) {
  const { closeSheet } = useSheet();
  const { showToast } = useToast();
  const { mutateAsync: register, isPending } = useRegister();
  const submit = () =>
    register({ id: eventId, lotId }).then(
      () => {
        haptic.success();
        closeSheet(() => showToast(t.sheet.done));
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  return (
    <View style={styles.sheet}>
      <Text>{t.sheet.text}</Text>
      <Text variant="callout" color="muted">
        {t.sheet.note}
      </Text>
      <Button
        variant="primary"
        full
        size="lg"
        label={t.sheet.go}
        loading={isPending}
        testID="register-confirm"
        onPress={() => void submit()}
      />
      <Button full variant="ghost" label={t.sheet.back} onPress={() => closeSheet()} />
    </View>
  );
}

const styles = StyleSheet.create({
  goal: { flex: 1, gap: space.xs, alignItems: 'flex-start' },
  flex: { flex: 1 },
  loading: { gap: space.lg },
  page: { gap: space.xxl, paddingTop: 0 },
  hero: {
    height: 400,
    marginHorizontal: -layout.gutter,
    paddingHorizontal: layout.gutter,
    paddingBottom: space.xl,
    justifyContent: 'flex-end',
    gap: space.md,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  footer: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  state: { paddingHorizontal: space.lg, paddingVertical: space.lg },
  sheet: { gap: space.lg },
});
