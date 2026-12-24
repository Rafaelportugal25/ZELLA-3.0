import { isSameDay, isSameMonth, startOfMonth } from 'date-fns';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { whenText } from '@/components/feature/event/EventCards';
import { LoadError } from '@/components/feature/LoadError';
import {
  Button,
  Card,
  EmptyState,
  MonthGrid,
  PressableScale,
  Screen,
  Skeleton,
  Text,
} from '@/components/ui';
import { useAgenda } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { formatDay, monthTitle } from '@/lib/dates';
import { openLot, priceText } from '@/lib/events';
import type { EventView } from '@/services';
import { radius, space, useTheme } from '@/theme';

const t = copy.agenda;

const on = (events: EventView[], day: Date) =>
  events.filter((event) => isSameDay(new Date(event.startsAt), day));

export default function AgendaScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/events');
  const agenda = useAgenda();
  const events = agenda.data;
  return (
    <Screen name="agenda" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      {events?.length === 0 ? (
        <EmptyState
          title={t.empty.title}
          text={t.empty.text}
          cta={{ label: t.empty.cta, onPress: () => router.navigate('/events') }}
        />
      ) : events ? (
        <Agenda events={events} />
      ) : agenda.isError ? (
        <LoadError onRetry={() => agenda.refetch()} />
      ) : (
        <>
          <Skeleton height={360} round={radius.lg} />
          <Skeleton height={200} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

function Agenda({ events }: { events: EventView[] }) {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [day, setDay] = useState<Date | null>(null);
  const shown = day ? on(events, day) : events;
  const months = [
    ...new Map(
      shown.map(({ startsAt }) => {
        const start = startOfMonth(new Date(startsAt));
        return [start.getTime(), start] as const;
      }),
    ).values(),
  ];
  return (
    <>
      <Calendar
        month={month}
        events={events}
        selected={day}
        onSelect={setDay}
        onMonth={(next) => {
          setMonth(next);
          setDay(null);
        }}
      />
      {day ? (
        <View style={styles.filter}>
          <Text variant="headline" accessibilityRole="header">
            {formatDay(day)}
          </Text>
          <Button
            size="sm"
            variant="ghost"
            label={t.all}
            testID="agenda-all"
            onPress={() => setDay(null)}
          />
        </View>
      ) : null}
      {months.map((start) => (
        <Card key={start.getTime()} style={styles.month} testID="agenda-month">
          <Text variant="title">{monthTitle(start)}</Text>
          {shown
            .filter(({ startsAt }) => isSameMonth(new Date(startsAt), start))
            .map((event, i) => (
              <Row key={event.id} event={event} first={i === 0} />
            ))}
        </Card>
      ))}
    </>
  );
}

interface CalendarProps {
  month: Date;
  events: EventView[];
  selected: Date | null;
  onSelect: (day: Date | null) => void;
  onMonth: (month: Date) => void;
}

function Calendar({ month, events, selected, onSelect, onMonth }: CalendarProps) {
  return (
    <Card style={styles.calendar}>
      <MonthGrid
        id="agenda"
        month={month}
        onMonth={onMonth}
        selected={selected}
        onSelect={(day) => onSelect(selected && isSameDay(day, selected) ? null : day)}
        isAvailable={(day) => on(events, day).length > 0}
        labelFor={(day) => t.eventsOn(formatDay(day), on(events, day).length)}
        marks={(day) =>
          on(events, day)
            .slice(0, 3)
            .map((event) => <Dot key={event.id} isGoing={event.isGoing} />)
        }
      />
      <View style={styles.legend}>
        {([true, false] as const).map((isGoing) => (
          <View key={String(isGoing)} style={styles.legendItem}>
            <Dot isGoing={isGoing} />
            <Text variant="callout" color="muted">
              {isGoing ? t.legend.going : t.legend.saved}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Full for confirmed, hollow for saved: not by color alone. */
function Dot({ isGoing }: { isGoing: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.dot,
        { borderColor: colors.blue, backgroundColor: isGoing ? colors.blue : 'transparent' },
      ]}
    />
  );
}

function Row({ event, first }: { event: EventView; first: boolean }) {
  const router = useAppRouter();
  const { colors } = useTheme();
  const status = event.checkedInAt
    ? copy.event.done
    : event.registeredLotId
      ? copy.event.registered
      : event.isGoing
        ? t.legend.going
        : t.legend.saved;
  const price = priceText(openLot(event).price);
  return (
    <PressableScale
      onPress={() => router.push(`/event/${event.id}`)}
      accessibilityLabel={[event.name, whenText(event), event.venue, status, price].join('. ')}
      testID={`agenda-${event.id}`}
      style={[styles.row, first ? null : { borderTopWidth: 1, borderTopColor: colors.line }]}
    >
      <View style={styles.rowText}>
        <Text variant="callout" color="muted">
          {whenText(event)}
        </Text>
        <Text variant="headline" numberOfLines={2}>
          {event.name}
        </Text>
        <Text variant="callout" color="muted" numberOfLines={1}>
          {event.venue}
        </Text>
      </View>
      <View style={styles.rowEnd}>
        <Text variant="headline" style={styles.small}>
          {price}
        </Text>
        <Text variant="callout" color={event.isGoing ? 'blueText' : 'muted'}>
          {status}
        </Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl },
  calendar: { gap: space.sm },
  dot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5 },
  legend: { flexDirection: 'row', gap: space.lg, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  filter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  month: { gap: space.sm, paddingHorizontal: space.xl },
  row: { flexDirection: 'row', gap: space.md, paddingVertical: space.lg },
  rowText: { flex: 1, gap: 3 },
  rowEnd: { alignItems: 'flex-end', gap: 3 },
  small: { fontSize: 14, lineHeight: 20 },
});
