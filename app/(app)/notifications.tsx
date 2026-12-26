import { differenceInCalendarDays } from 'date-fns';
import type { Href } from 'expo-router';
import {
  CalendarDays,
  CheckCheck,
  ClipboardList,
  MessageCircle,
  Settings,
  ShieldAlert,
  Trophy,
  UserRoundPlus,
  UsersRound,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { LoadMore } from '@/components/feature/LoadMore';
import { PushCard } from '@/components/feature/PushCard';
import { LoadError } from '@/components/feature/LoadError';
import {
  Avatar,
  Button,
  EmptyState,
  IconButton,
  PressableScale,
  Screen,
  Skeleton,
  Text,
  useToast,
} from '@/components/ui';
import {
  useAnswerRequest,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { timeAgo } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import type { NotificationView } from '@/services';
import { fonts, radius, space, useTheme } from '@/theme';

const t = copy.notifications;

const icons: Record<NotificationView['kind'], LucideIcon> = {
  kudos: Zap,
  comment: MessageCircle,
  connection: UserRoundPlus,
  event: CalendarDays,
  community: UsersRound,
  plan: ClipboardList,
  moderation: ShieldAlert,
  record: Trophy,
};

const GROUPS = ['today', 'week', 'older'] as const;
const groupOf = ({ createdAt }: NotificationView): (typeof GROUPS)[number] => {
  const days = differenceInCalendarDays(new Date(), new Date(createdAt));
  return days === 0 ? 'today' : days < 7 ? 'week' : 'older';
};

export default function NotificationsScreen() {
  const router = useAppRouter();
  const goBack = useGoBack();
  const { showToast } = useToast();
  const notifications = useNotifications();
  const { mutate: markAllRead } = useMarkAllNotificationsRead();
  const all = notifications.data;
  return (
    <Screen
      name="notifications"
      header={{
        title: t.title,
        onBack: goBack,
        actions: (
          <>
            {all?.some(({ read }) => !read) ? (
              <IconButton
                icon={CheckCheck}
                label={t.markAll}
                testID="mark-all-read"
                onPress={() =>
                  markAllRead(undefined, {
                    onSuccess: () => showToast(t.allRead),
                    onError: (error: unknown) => showToast(errorText(error), 'error'),
                  })
                }
              />
            ) : null}
            <IconButton
              icon={Settings}
              label={t.settings}
              testID="notifications-settings"
              onPress={() => router.push('/settings')}
            />
          </>
        ),
      }}
      contentStyle={styles.page}
    >
      <PushCard />
      {all ? (
        all.length === 0 ? (
          <EmptyState
            title={t.empty.title}
            text={t.empty.text}
            cta={{ label: t.empty.cta, onPress: () => router.push('/people') }}
          />
        ) : (
          GROUPS.map((group) => {
            const items = all.filter((item) => groupOf(item) === group);
            return items.length === 0 ? null : (
              <View key={group} testID={`notifications-${group}`}>
                <Text variant="headline" accessibilityRole="header" style={styles.title}>
                  {t.groups[group]}
                </Text>
                {items.map((item) => (
                  <Row key={item.id} item={item} />
                ))}
              </View>
            );
          }).concat(<LoadMore key="more" list={notifications} />)
        )
      ) : notifications.isError ? (
        <LoadError onRetry={() => notifications.refetch()} />
      ) : (
        [1, 2, 3, 4, 5, 6, 7].map((i) => <Skeleton key={i} height={56} />)
      )}
    </Screen>
  );
}

function Row({ item }: { item: NotificationView }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const { mutate: markRead } = useMarkNotificationRead();
  const { id, kind, actor, text, href, createdAt, read } = item;
  const Icon = icons[kind];
  const when = timeAgo(createdAt);
  // Only a request leads to the requests.
  const isRequest = actor && href.startsWith('/people');
  return (
    <View style={[styles.item, { borderBottomColor: colors.line }]}>
      <PressableScale
        onPress={() => {
          if (!read) markRead(id);
          router.push(href as Href);
        }}
        accessibilityLabel={[read ? null : t.unread, actor?.name, text, when]
          .filter(Boolean)
          .join('. ')}
        testID={`notification-${id}`}
        style={styles.row}
      >
        {actor ? (
          <View>
            <Avatar id={actor.id} name={actor.name} />
            <View
              style={[styles.badge, { backgroundColor: colors.surface, borderColor: colors.line }]}
            >
              <Icon size={12} color={colors.ink} strokeWidth={2} />
            </View>
          </View>
        ) : (
          <View
            style={[styles.icon, { backgroundColor: colors.surface, borderColor: colors.line }]}
          >
            <Icon size={20} color={colors.ink} strokeWidth={1.75} />
          </View>
        )}
        <View style={styles.text}>
          <Text style={read ? null : styles.bold}>
            {actor ? <Text style={styles.bold}>{actor.name} </Text> : null}
            {text}
          </Text>
          <Text variant="callout" color="muted">
            {when}
          </Text>
        </View>
        {read ? null : (
          <View
            testID={`unread-${id}`}
            style={[styles.dot, { backgroundColor: colors.blue, borderColor: colors.onBlue }]}
          />
        )}
      </PressableScale>
      {isRequest ? <Answer item={item} actor={actor} /> : null}
    </View>
  );
}

/** Accepts or refuses right here. Afterwards, says what was decided. */
function Answer({
  item: { id },
  actor,
}: {
  item: NotificationView;
  actor: NonNullable<NotificationView['actor']>;
}) {
  const { showToast } = useToast();
  const { mutateAsync: answer, isPending } = useAnswerRequest();
  const { mutate: markRead } = useMarkNotificationRead();
  if (actor.connection !== 'received') {
    const isConnected = actor.connection === 'connected';
    return (
      <Animated.View entering={FadeIn.duration(260)} style={styles.answer}>
        <Text variant="callout" color={isConnected ? 'blueText' : 'muted'}>
          {isConnected ? copy.people.nowConnected : copy.people.declined}
        </Text>
      </Animated.View>
    );
  }
  const reply = (accept: boolean) => {
    answer({ userId: actor.id, accept }).then(
      () => {
        if (accept) haptic.success();
        markRead(id);
        showToast(accept ? copy.people.accepted : copy.people.declined);
      },
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  };
  return (
    <View style={styles.answer}>
      <Button
        size="sm"
        variant="secondary"
        label={copy.people.accept}
        accessibilityLabel={copy.people.acceptName(actor.name)}
        disabled={isPending}
        testID={`accept-${actor.id}`}
        onPress={() => reply(true)}
      />
      <Button
        size="sm"
        variant="secondary"
        label={copy.people.decline}
        accessibilityLabel={copy.people.declineName(actor.name)}
        disabled={isPending}
        testID={`decline-${actor.id}`}
        onPress={() => reply(false)}
      />
    </View>
  );
}

const ICON = 44;

const styles = StyleSheet.create({
  page: { gap: space.xl },
  title: { marginBottom: space.xs },
  item: { borderBottomWidth: 1, paddingVertical: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56 },
  icon: {
    width: ICON,
    height: ICON,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  bold: { fontFamily: fonts.semibold },
  dot: { width: 10, height: 10, borderRadius: radius.pill, borderWidth: 1 },
  answer: {
    flexDirection: 'row',
    gap: space.sm,
    marginLeft: ICON + space.md,
    marginTop: space.sm,
  },
});
