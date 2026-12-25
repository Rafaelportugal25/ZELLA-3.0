import { useLocalSearchParams } from 'expo-router';
import { SlidersHorizontal } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { LoadMore } from '@/components/feature/LoadMore';
import { LoadError } from '@/components/feature/LoadError';
import { Network } from '@/components/feature/people/Network';
import { PeopleFilterSheet } from '@/components/feature/people/PeopleFilterSheet';
import { PartnerCard, PersonRow } from '@/components/feature/people/PersonCard';
import { Requests } from '@/components/feature/people/Requests';
import {
  ChipGroup,
  EmptyState,
  IconButton,
  ListGroup,
  Screen,
  SegmentedControl,
  Skeleton,
  useSheet,
} from '@/components/ui';
import { sportList } from '@/data/sports';
import { useMe, useNetwork, useRequests, useSuggestions } from '@/hooks/queries';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import {
  extraPeopleFilters,
  filterPeople,
  NO_PEOPLE_FILTERS,
  trainingPartner,
  type PeopleFilters,
} from '@/lib/people';
import type { UserView } from '@/services';
import { layout, radius, space } from '@/theme';
import type { SportId, User } from '@/types/models';

const t = copy.people;
type Tab = keyof typeof t.tabs;
const TABS: Tab[] = ['suggestions', 'requests', 'network'];

export default function PeopleScreen() {
  const goBack = useGoBack();
  const { openSheet } = useSheet();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(TABS.find((id) => id === params.tab) ?? 'suggestions');
  const [filters, setFilters] = useState(NO_PEOPLE_FILTERS);
  const me = useMe();
  const suggestions = useSuggestions();
  const requests = useRequests();
  const network = useNetwork();
  const query = { suggestions, requests, network }[tab];
  const extra = extraPeopleFilters(filters);
  const people = query.data;
  const pending = requests.data?.length ?? 0;

  return (
    <Screen
      name="people"
      header={{
        title: t.title,
        onBack: goBack,
        actions:
          tab !== 'requests' && me.data && people ? (
            <IconButton
              icon={SlidersHorizontal}
              label={extra > 0 ? t.filtersOn(extra) : t.filters}
              badge={extra}
              testID="people-filters"
              onPress={() =>
                openSheet(
                  <PeopleFilterSheet
                    people={people}
                    me={me.data}
                    initial={filters}
                    onApply={setFilters}
                  />,
                  { title: t.filters },
                )
              }
            />
          ) : null,
      }}
      contentStyle={styles.page}
    >
      <SegmentedControl
        options={TABS.map((value) => ({
          value,
          label: value === 'requests' ? t.requestsTab(pending) : t.tabs[value],
        }))}
        value={tab}
        onChange={setTab}
        accessibilityLabel={t.tabsLabel}
      />
      {me.data && people ? (
        tab === 'requests' ? (
          <Requests requests={people} me={me.data} onSuggestions={() => setTab('suggestions')} />
        ) : (
          <Filtered
            key={tab}
            tab={tab}
            people={people}
            me={me.data}
            filters={filters}
            onFilters={setFilters}
            onSuggestions={() => setTab('suggestions')}
            more={tab === 'suggestions' ? <LoadMore list={suggestions} /> : null}
          />
        )
      ) : me.isError || query.isError ? (
        <LoadError
          onRetry={() => {
            void me.refetch();
            void query.refetch();
          }}
        />
      ) : (
        [220, 170, 170].map((height, i) => <Skeleton key={i} height={height} round={radius.lg} />)
      )}
    </Screen>
  );
}

interface FilteredProps {
  tab: Exclude<Tab, 'requests'>;
  people: UserView[];
  me: User;
  filters: PeopleFilters;
  onFilters: (filters: PeopleFilters) => void;
  onSuggestions: () => void;
  more: React.ReactNode;
}

function Filtered({ tab, people, me, filters, onFilters, onSuggestions, more }: FilteredProps) {
  const present = new Set(people.flatMap((user) => user.sports));
  const options = [
    { value: 'all' as const, label: t.allSports },
    ...sportList
      .filter(({ id }) => present.has(id))
      // What the person practises comes first.
      .sort((a, b) => Number(me.sports.includes(b.id)) - Number(me.sports.includes(a.id)))
      .map(({ id, name, icon }) => ({ value: id, label: name, icon })),
  ];
  const shown = filterPeople(people, me, filters);
  const clear = () => onFilters(NO_PEOPLE_FILTERS);
  return (
    <>
      {people.length > 0 ? (
        <ChipGroup<SportId | 'all'>
          options={options}
          value={[filters.sport ?? 'all']}
          onToggle={(value) => onFilters({ ...filters, sport: value === 'all' ? null : value })}
          accessibilityLabel={t.sport}
          style={styles.edge}
          contentStyle={styles.edgeContent}
        />
      ) : null}
      {tab === 'network' ? (
        <Network
          me={me}
          network={people}
          shown={shown}
          onSuggestions={onSuggestions}
          onClear={clear}
        />
      ) : people.length === 0 ? (
        <EmptyState {...t.noSuggestions} />
      ) : shown.length === 0 ? (
        <EmptyState {...t.none} cta={{ label: t.clear, onPress: clear }} />
      ) : (
        <Suggestions people={shown} me={me} />
      )}
      {more}
    </>
  );
}

function Suggestions({ people, me }: { people: UserView[]; me: User }) {
  const partner = trainingPartner(me, people);
  const others = people.filter((user) => user.id !== partner?.user.id);
  return (
    <>
      {partner ? <PartnerCard user={partner.user} reason={partner.reason} me={me} /> : null}
      {others.length > 0 ? (
        <ListGroup>
          {others.map((user) => (
            <PersonRow key={user.id} user={user} me={me} />
          ))}
        </ListGroup>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.lg },
  edge: { marginHorizontal: -layout.gutter, flexGrow: 0 },
  edgeContent: { paddingHorizontal: layout.gutter },
});
