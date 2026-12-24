import { StyleSheet, View } from 'react-native';

import { Avatar, PressableScale, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { activityMetrics } from '@/lib/metrics';
import { coverOf } from '@/lib/communities';
import { useUnits } from '@/hooks/use-units';
import { copy } from '@/lib/copy';
import type { MessageView } from '@/services';
import { radius, space, useTheme } from '@/theme';

import { whenText } from '../event/EventCards';
import { EventPhoto } from '../event/EventPhoto';
import { postHeadline } from '../post/use-post-actions';
import { WorkoutMedia } from '../post/WorkoutMedia';

const t = copy.messages;

/** Workout, event or post inside a conversation. Opens what it shows. */
export function SharedCard({ message, onHold }: { message: MessageView; onHold: () => void }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const units = useUnits();
  const { attachment, activity, event, post, community } = message;
  if (!attachment) return null;
  const box = [styles.card, { backgroundColor: colors.surface, borderColor: colors.line }];
  const card = activity
    ? {
        href: `/activity/${activity.id}` as const,
        title: activity.title,
        line: activityMetrics(activity, units)
          .slice(0, 2)
          .map(({ value, unit }) => [value, unit].filter(Boolean).join(' '))
          .join(' · '),
        media: <WorkoutMedia activity={activity} />,
        label: sports[activity.sport].name,
      }
    : event
      ? {
          href: `/event/${event.id}` as const,
          title: event.name,
          line: whenText(event),
          media: <EventPhoto event={event} shape="wide" />,
          label: t.shared.event,
        }
      : post
        ? {
            href: `/post/${post.id}` as const,
            title: postHeadline(post),
            line: post.author.name,
            media: null,
            label: t.shared.post,
          }
        : community
          ? {
              href: `/community/${community.id}` as const,
              title: community.name,
              line: `${copy.communities.kinds[community.kind]} · ${community.neighborhood}`,
              media: <EventPhoto event={coverOf(community)} shape="wide" />,
              label: t.shared.community,
            }
          : null;
  if (!card) {
    return (
      <View style={[box, styles.body]}>
        <Text variant="caption" color="muted">
          {t.gone}
        </Text>
      </View>
    );
  }
  return (
    <PressableScale
      onPress={() => router.push(card.href)}
      onLongPress={onHold}
      accessibilityLabel={t.openCard(t.shared[attachment.kind], card.title)}
      testID={`card-${attachment.id}`}
      style={box}
    >
      {card.media ? <View style={styles.media}>{card.media}</View> : null}
      <View style={styles.body}>
        <Text variant="overline" color="brandText">
          {card.label}
        </Text>
        <Text variant="h3" numberOfLines={3}>
          {card.title}
        </Text>
        <View style={styles.line}>
          {post ? <Avatar id={post.author.id} name={post.author.name} size="xs" /> : null}
          <Text variant="caption" color="muted">
            {card.line}
          </Text>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { width: 248, borderRadius: radius.card, borderWidth: 1, overflow: 'hidden' },
  media: { height: 110, overflow: 'hidden' },
  body: { padding: space.md, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});
