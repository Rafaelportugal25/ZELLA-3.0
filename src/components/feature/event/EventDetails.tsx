import { Check, ChevronRight, Clock, MapIcon, MapPin } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import {
  ActivityMap,
  Avatar,
  AvatarStack,
  Button,
  Card,
  LineChart,
  PlaceMap,
  PressableScale,
  Skeleton,
  SlotPicker,
  Text,
  useSheet,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sports } from '@/data/sports';
import { useEventPeople, useMe } from '@/hooks/queries';
import { useIsReal } from '@/hooks/use-auth';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatDay, formatTime } from '@/lib/dates';
import { buildElevation, goingText, priceText } from '@/lib/events';
import { formatNumber } from '@/lib/format';
import type { EventView } from '@/services';
import { radius, space, useTheme } from '@/theme';
import type { User } from '@/types/models';

import { LoadError } from '../LoadError';

const t = copy.event;

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const openMap = ({ venue, neighborhood, city }: EventView) =>
  Linking.openURL(
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue}, ${neighborhood}, ${cities[city].name}`)}`,
  ).catch(() => undefined);

export function WhenAndWhere({ event }: { event: EventView }) {
  const isReal = useIsReal();
  const { colors } = useTheme();
  const router = useAppRouter();
  const { organizer } = event;
  return (
    <Card style={styles.info}>
      <View style={styles.line}>
        <Clock size={20} color={colors.blueText} strokeWidth={1.75} />
        <View style={styles.flex}>
          <Text variant="headline">{formatDay(event.startsAt)}</Text>
          <Text variant="callout" color="muted">
            {formatTime(event.startsAt)}
          </Text>
        </View>
      </View>
      <View style={styles.line}>
        <MapPin size={20} color={colors.blueText} strokeWidth={1.75} />
        <View style={styles.flex}>
          <Text variant="headline">{event.venue}</Text>
          <Text variant="callout" color="muted">
            {event.neighborhood}
          </Text>
        </View>
      </View>
      {isReal ? (
        <Button
          size="sm"
          variant="secondary"
          icon={MapIcon}
          label={t.openMap}
          testID="event-map"
          onPress={() => void openMap(event)}
        />
      ) : (
        <View style={styles.place}>
          <PlaceMap seed={event.venue} accessibilityLabel={t.map(event.venue)} />
        </View>
      )}
      <PressableScale
        onPress={() => router.push(`/community/${organizer.id}`)}
        accessibilityLabel={`${t.organizer}: ${organizer.name}`}
        testID="event-organizer"
        style={styles.line}
      >
        <Avatar id={organizer.id} name={organizer.name} />
        <View style={styles.flex}>
          <Text variant="callout" color="muted">
            {t.organizer}
          </Text>
          <Text variant="headline">{organizer.name}</Text>
        </View>
        <ChevronRight size={20} color={colors.muted} strokeWidth={1.75} />
      </PressableScale>
    </Card>
  );
}

export function WhoGoes({ event }: { event: EventView }) {
  const { colors } = useTheme();
  const { openSheet } = useSheet();
  const going = event.connectionsGoing;
  const text = goingText(going);
  const count = t.people(formatNumber(event.goingCount), event.goingCount === 1);
  return (
    <Section title={t.who}>
      <Card
        onPress={() => openSheet(<People event={event} />, { title: t.who })}
        accessibilityLabel={`${text}. ${count}. ${t.everyone}`}
        testID="event-people"
        style={styles.line}
      >
        {going.length > 0 ? <AvatarStack people={going} max={3} /> : null}
        <View style={styles.flex}>
          <Text variant="headline" style={styles.small}>
            {text}
          </Text>
          <Text variant="callout" color="muted">
            {count}
          </Text>
        </View>
        <ChevronRight size={20} color={colors.muted} strokeWidth={1.75} />
      </Card>
    </Section>
  );
}

function People({ event }: { event: EventView }) {
  const me = useMe().data;
  const people = useEventPeople(event.id);
  if (people.isError) return <LoadError onRetry={() => people.refetch()} />;
  if (!people.data || !me) {
    return (
      <View style={styles.people}>
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} height={44} />
        ))}
      </View>
    );
  }
  const isClose = (user: User) =>
    user.id === me.id ||
    me.connectionIds.includes(user.id) ||
    event.connectionsGoing.some(({ id }) => id === user.id);
  const others = people.data.filter((user) => !isClose(user));
  const rest = event.goingCount - people.data.length;
  return (
    <View style={styles.people}>
      <Group title={t.connections} users={people.data.filter(isClose)} meId={me.id} />
      <Group title={t.others} users={others} meId={me.id} />
      {rest > 0 ? (
        <Text variant="callout" color="muted">
          {t.more(formatNumber(rest), rest === 1)}
        </Text>
      ) : null}
    </View>
  );
}

function Group({ title, users, meId }: { title: string; users: User[]; meId: string }) {
  const router = useAppRouter();
  const { closeSheet } = useSheet();
  if (users.length === 0) return null;
  return (
    <>
      <Text variant="label" color="subtle">
        {title}
      </Text>
      {users.map((user) => (
        <PressableScale
          key={user.id}
          onPress={() => closeSheet(() => router.push(`/profile/${user.id}`))}
          accessibilityLabel={user.name}
          testID={`person-${user.id}`}
          style={styles.line}
        >
          <Avatar id={user.id} name={user.name} />
          <View style={styles.flex}>
            <Text variant="headline">{user.id === meId ? t.you : user.name}</Text>
            <Text variant="callout" color="muted" numberOfLines={1}>
              {user.headline}
            </Text>
          </View>
        </PressableScale>
      ))}
    </>
  );
}

/** Demo only: the course is drawn, not measured. */
export function Course({ event }: { event: EventView }) {
  const { colors } = useTheme();
  const isReal = useIsReal();
  if (isReal || event.elevationM === undefined) return null;
  const climb = t.climb(formatNumber(event.elevationM));
  return (
    <Section title={t.course}>
      <View style={styles.map}>
        <ActivityMap activityId={event.id} accessibilityLabel={t.courseMap(event.name)} />
      </View>
      <Card style={styles.climb}>
        <View style={styles.spread}>
          <Text variant="headline">{event.distance}</Text>
          <Text variant="headline" color="muted">
            {climb}
          </Text>
        </View>
        <LineChart
          values={buildElevation(event)}
          format={(value) => `${formatNumber(value)} m`}
          color={colors.blue}
          ends={[t.start, t.finish]}
          height={96}
          accessibilityLabel={`${t.climbChart}. ${climb}`}
        />
      </Card>
    </Section>
  );
}

export function Bullets({ title, items }: { title: string; items: string[] }) {
  const { colors } = useTheme();
  if (items.length === 0) return null;
  return (
    <Section title={title}>
      <Card style={styles.bullets}>
        {items.map((item) => (
          <View key={item} style={styles.bullet}>
            <Check size={18} color={colors.blueText} strokeWidth={2} />
            <Text style={styles.flex}>{item}</Text>
          </View>
        ))}
      </Card>
    </Section>
  );
}

interface LotsProps {
  event: EventView;
  value: string;
  onChange: (lotId: string) => void;
}

export function Lots({ event, value, onChange }: LotsProps) {
  // A free event has a single choice, already in the footer.
  if (event.lots.every((lot) => lot.price === 0)) return null;
  return (
    <Section title={t.lots}>
      <SlotPicker
        accessibilityLabel={t.lots}
        testID="lot"
        value={value}
        onChange={onChange}
        slots={event.lots.map((lot) => ({
          id: lot.id,
          title: lot.name,
          note: lot.soldOut ? t.soldOut : t.available,
          value: priceText(lot.price),
          disabled: lot.soldOut || (event.registeredLotId !== null && lot.id !== value),
        }))}
      />
    </Section>
  );
}

export const sportTags = (event: EventView) =>
  [sports[event.sport].name, event.distance, copy.events.levels[event.level]].filter(
    (label) => label !== undefined,
  );

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: space.md },
  info: { gap: space.lg },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  small: { fontSize: 14, lineHeight: 20 },
  place: { height: 130, borderRadius: radius.md, overflow: 'hidden' },
  people: { gap: space.md },
  map: { height: 180, borderRadius: radius.lg, overflow: 'hidden' },
  climb: { gap: space.md },
  spread: { flexDirection: 'row', justifyContent: 'space-between' },
  bullets: { gap: space.md },
  bullet: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
});
