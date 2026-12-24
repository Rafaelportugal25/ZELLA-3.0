import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { AvatarStack, Card, PressableScale, Text } from '@/components/ui';
import { sports } from '@/data/sports';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatDay, formatTime } from '@/lib/dates';
import { goingText, openLot, priceText } from '@/lib/events';
import type { EventView } from '@/services';
import { fonts, gradients, radius, space, ThemeScope, useTheme } from '@/theme';

import { EventPhoto } from './EventPhoto';

const t = copy.events;

export const whenText = ({ startsAt }: Pick<EventView, 'startsAt'>) =>
  `${formatDay(startsAt)}, ${formatTime(startsAt)}`;

/** Small label over a photo. */
export function PhotoTag({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: colors.tabBar, borderColor: colors.line }]}>
      <Text variant="caption" style={styles.tagText}>
        {label}
      </Text>
    </View>
  );
}

/** Tall card of the carousel. */
export function FeaturedEvent({ event, width }: { event: EventView; width: number }) {
  const router = useAppRouter();
  const { connectionsGoing: going } = event;
  return (
    <PressableScale
      onPress={() => router.push(`/event/${event.id}`)}
      accessibilityLabel={`${event.name}. ${whenText(event)}. ${goingText(going)}`}
      testID={`featured-${event.id}`}
      style={[styles.featured, { width }]}
    >
      <EventPhoto event={event} shape="tall" />
      <LinearGradient
        colors={gradients.photoScrim}
        locations={[0.25, 0.9]}
        style={StyleSheet.absoluteFill}
      />
      <ThemeScope scheme="dark">
        <View style={styles.tags}>
          <PhotoTag label={sports[event.sport].name} />
          {event.distance ? <PhotoTag label={event.distance} /> : null}
        </View>
        <View style={styles.featuredText}>
          <Text style={styles.name} numberOfLines={2}>
            {event.name}
          </Text>
          <Text variant="h3" style={styles.small}>
            {whenText(event)}
          </Text>
          <View style={styles.going}>
            {going.length > 0 ? <AvatarStack people={going} max={3} on="bg" /> : null}
            <Text variant="caption" style={styles.flex} numberOfLines={1}>
              {goingText(going)}
            </Text>
          </View>
        </View>
      </ThemeScope>
    </PressableScale>
  );
}

/** Line of the lists. */
export function EventRow({ event }: { event: EventView }) {
  const router = useAppRouter();
  const count = event.connectionsGoing.length;
  const price = priceText(openLot(event).price);
  const place = `${event.venue}, ${event.neighborhood}`;
  const people = [
    event.isGoing ? t.going : null,
    count > 0 ? t.connectionsCount(count) : null,
  ].filter(Boolean);
  return (
    <Card
      onPress={() => router.push(`/event/${event.id}`)}
      accessibilityLabel={[event.name, whenText(event), place, price, ...people].join('. ')}
      testID={`event-${event.id}`}
      style={styles.row}
    >
      <View style={styles.thumb}>
        <EventPhoto event={event} shape="square" />
      </View>
      <View style={styles.rowText}>
        <Text variant="h3" numberOfLines={2}>
          {event.name}
        </Text>
        <Text variant="caption" color="brandText">
          {whenText(event)}
        </Text>
        <Text variant="caption" color="muted" numberOfLines={1}>
          {place}
        </Text>
        <View style={styles.rowEnd}>
          <Text variant="caption" style={styles.price}>
            {price}
          </Text>
          <Text variant="caption" color={event.isGoing ? 'goodText' : 'muted'} numberOfLines={1}>
            {people.join(' · ')}
          </Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  tag: {
    paddingHorizontal: space.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  tagText: { fontFamily: fonts.semibold },
  featured: {
    height: 320,
    borderRadius: radius.hero,
    overflow: 'hidden',
    padding: space.lg,
    justifyContent: 'space-between',
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  featuredText: { gap: space.sm },
  name: {
    fontFamily: fonts.number,
    fontSize: 34,
    lineHeight: 36,
    textTransform: 'uppercase',
  },
  small: { fontSize: 14, lineHeight: 18 },
  going: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 36 },
  row: { flexDirection: 'row', gap: space.lg, padding: space.md },
  thumb: { width: 84, minHeight: 96, borderRadius: radius.inner, overflow: 'hidden' },
  rowText: { flex: 1, gap: 3, justifyContent: 'center' },
  rowEnd: { flexDirection: 'row', justifyContent: 'space-between', gap: space.sm, marginTop: 2 },
  price: { fontFamily: fonts.semibold },
});
