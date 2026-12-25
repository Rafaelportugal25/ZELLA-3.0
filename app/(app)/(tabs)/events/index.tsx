import { addDays, isSameDay, startOfDay } from 'date-fns';
import { CalendarDays, SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { EventRow, FeaturedEvent } from '@/components/feature/event/EventCards';
import { FilterSheet } from '@/components/feature/event/FilterSheet';
import { LoadMore } from '@/components/feature/LoadMore';
import { LoadError } from '@/components/feature/LoadError';
import {
  Button,
  ChipGroup,
  DateStrip,
  EmptyState,
  IconButton,
  Screen,
  SegmentedControl,
  Skeleton,
  Text,
  useFrameSize,
  useSheet,
} from '@/components/ui';
import { cities } from '@/data/places';
import { sportList } from '@/data/sports';
import { useEvents, useMe } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { formatDay } from '@/lib/dates';
import {
  eventSections,
  extraFilterCount,
  filterEvents,
  NO_FILTERS,
  type EventFilters,
} from '@/lib/events';
import type { EventView } from '@/services';
import { layout, radius, space } from '@/theme';
import type { CityId, SportId } from '@/types/models';

const t = copy.events;
const cityOptions = (['rj', 'sp'] satisfies CityId[]).map((value) => ({
  value,
  label: cities[value].short,
}));
/** Six weeks. Later events are still in the list. */
const STRIP_DAYS = 42;

export default function EventsScreen() {
  const router = useAppRouter();
  const { openSheet } = useSheet();
  const me = useMe();
  const [picked, setPicked] = useState<CityId | null>(null);
  const city = picked ?? me.data?.city;
  const events = useEvents({ city });
  const [filters, setFilters] = useState(NO_FILTERS);
  const [refreshing, setRefreshing] = useState(false);
  const extra = extraFilterCount(filters);
  // While the city is unknown the list would mix both.
  const all = city ? events.data : undefined;

  const refresh = async () => {
    setRefreshing(true);
    await events.refetch();
    setRefreshing(false);
  };

  return (
    <Screen
      name="events"
      withTabBar
      header={{
        title: t.title,
        actions: (
          <IconButton
            icon={SlidersHorizontal}
            label={extra > 0 ? t.filtersOn(extra) : t.filters}
            badge={extra}
            testID="events-filters"
            onPress={() =>
              openSheet(<FilterSheet events={all ?? []} initial={filters} onApply={setFilters} />, {
                title: t.filters,
              })
            }
          />
        ),
      }}
      contentStyle={styles.page}
      onRefresh={() => void refresh()}
      refreshing={refreshing}
    >
      <View style={styles.top}>
        <View style={styles.city}>
          <SegmentedControl
            options={cityOptions}
            value={city ?? 'rj'}
            onChange={(value) => {
              setPicked(value);
              // The days and sports of one city may not exist in the other.
              setFilters((f) => ({ ...f, day: null, sport: null }));
            }}
            accessibilityLabel={t.city}
          />
        </View>
        <Button
          variant="secondary"
          icon={CalendarDays}
          label={t.agenda}
          testID="open-agenda"
          onPress={() => router.push('/agenda')}
        />
      </View>
      {all ? (
        <>
          <Explore key={city} events={all} filters={filters} onChange={setFilters} />
          <LoadMore list={events} />
        </>
      ) : events.isError || me.isError ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void events.refetch();
          }}
        />
      ) : (
        <>
          <Skeleton height={320} round={radius.xl} />
          <Skeleton height={84} round={radius.md} />
          <Skeleton height={46} round={radius.pill} />
          <Skeleton height={120} round={radius.lg} />
        </>
      )}
    </Screen>
  );
}

function Explore({
  events,
  filters,
  onChange,
}: {
  events: EventView[];
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
}) {
  const router = useAppRouter();
  const { width } = useFrameSize();
  const now = new Date();
  const today = startOfDay(now);
  const days = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(today, i));
  const featured = events.filter((event) => event.featured);
  const present = new Set(events.map((event) => event.sport));
  const sportOptions = [
    { value: 'all' as const, label: t.allSports },
    ...sportList
      .filter(({ id }) => present.has(id))
      .map(({ id, name, icon }) => ({ value: id, label: name, icon })),
  ];
  const shown = filterEvents(events, filters);
  const anyDay = filterEvents(events, { ...filters, day: null });
  const sections = filters.day
    ? [{ id: 'day', title: formatDay(filters.day), events: shown }]
    : eventSections(shown, now).map((s) => ({ ...s, title: t.sections[s.id] }));

  return (
    <>
      {featured.length > 0 ? (
        <View style={styles.block}>
          <Text variant="headline" accessibilityRole="header">
            {t.featured}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={width * 0.78 + space.md}
            style={styles.edge}
            contentContainerStyle={styles.edgeContent}
          >
            {featured.map((event) => (
              <FeaturedEvent key={event.id} event={event} width={width * 0.78} />
            ))}
          </ScrollView>
        </View>
      ) : null}
      <View style={styles.block}>
        <DateStrip
          days={days}
          value={filters.day}
          onChange={(day) => onChange({ ...filters, day })}
          isAvailable={(day) => anyDay.some((e) => isSameDay(new Date(e.startsAt), day))}
          accessibilityLabel={t.byDay}
        />
        <ChipGroup<SportId | 'all'>
          options={sportOptions}
          value={[filters.sport ?? 'all']}
          onToggle={(value) => onChange({ ...filters, sport: value === 'all' ? null : value })}
          accessibilityLabel={t.sport}
          style={styles.edge}
          contentStyle={styles.chips}
        />
      </View>
      {events.length === 0 ? (
        <EmptyState
          title={t.empty.title}
          text={t.empty.text}
          cta={{ label: t.empty.cta, onPress: () => router.push('/communities') }}
        />
      ) : shown.length === 0 ? (
        <EmptyState {...t.none} cta={{ label: t.clear, onPress: () => onChange(NO_FILTERS) }} />
      ) : (
        sections.map((section) => (
          <View key={section.id} style={styles.section} testID={`section-${section.id}`}>
            <Text variant="headline" accessibilityRole="header">
              {section.title}
            </Text>
            {section.events.map((event) => (
              <EventRow key={event.id} event={event} />
            ))}
          </View>
        ))
      )}
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xxl },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  city: { width: 136 },
  block: { gap: space.md },
  section: { gap: space.md },
  edge: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  edgeContent: { paddingHorizontal: layout.gutter, gap: space.md },
  chips: { paddingHorizontal: layout.gutter },
});
