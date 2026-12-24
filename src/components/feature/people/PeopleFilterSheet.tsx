import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, OptionChips, useSheet } from '@/components/ui';
import { copy } from '@/lib/copy';
import { filterPeople, NO_PEOPLE_FILTERS, type PeopleFilters } from '@/lib/people';
import { space } from '@/theme';
import type { User } from '@/types/models';

const t = copy.people;
const keys = <T extends string>(names: Record<T, string>) => Object.keys(names) as T[];

interface PeopleFilterSheetProps {
  people: User[];
  me: User;
  initial: PeopleFilters;
  onApply: (filters: PeopleFilters) => void;
}

/** Nothing changes until the button is pressed. */
export function PeopleFilterSheet({ people, me, initial, onApply }: PeopleFilterSheetProps) {
  const { closeSheet } = useSheet();
  const [filters, setFilters] = useState(initial);
  const change = (changes: Partial<PeopleFilters>) => setFilters((f) => ({ ...f, ...changes }));
  return (
    <View style={styles.root}>
      <OptionChips
        id="reach"
        label={t.reach}
        options={keys(t.reaches)}
        names={t.reaches}
        value={filters.reach}
        onChange={(reach) => change({ reach })}
      />
      <OptionChips
        id="level"
        label={t.level}
        options={keys(t.levels)}
        names={t.levels}
        value={filters.level}
        onChange={(level) => change({ level })}
      />
      <OptionChips
        id="time"
        label={t.time}
        options={keys(t.times)}
        names={t.times}
        value={filters.time}
        onChange={(time) => change({ time })}
      />
      <Button
        full
        size="lg"
        variant="secondary"
        label={t.show(filterPeople(people, me, filters).length)}
        testID="filter-apply"
        onPress={() => {
          onApply(filters);
          closeSheet();
        }}
      />
      <Button
        full
        variant="ghost"
        label={t.clear}
        testID="filter-clear"
        onPress={() => change({ ...NO_PEOPLE_FILTERS, sport: filters.sport })}
      />
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: space.xl } });
