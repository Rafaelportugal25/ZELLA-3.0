import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Checkbox, OptionChips, useSheet } from '@/components/ui';
import { copy } from '@/lib/copy';
import { filterEvents, NO_FILTERS, type EventFilters } from '@/lib/events';
import type { EventView } from '@/services';
import { space } from '@/theme';

const t = copy.events;
const LEVELS = ['any', 'beginner', 'intermediate', 'advanced'] as const;

interface FilterSheetProps {
  events: EventView[];
  initial: EventFilters;
  onApply: (filters: EventFilters) => void;
}

/** Less used filters. Nothing changes until the button is pressed. */
export function FilterSheet({ events, initial, onApply }: FilterSheetProps) {
  const { closeSheet } = useSheet();
  const [filters, setFilters] = useState(initial);
  const change = (changes: Partial<EventFilters>) => setFilters((f) => ({ ...f, ...changes }));
  const { distance, price, level, connectionsOnly } = NO_FILTERS;
  return (
    <View style={styles.root}>
      <OptionChips
        id="distance"
        label={t.distance}
        options={Object.keys(t.distances) as (keyof typeof t.distances)[]}
        names={t.distances}
        value={filters.distance}
        onChange={(value) => change({ distance: value })}
      />
      <OptionChips
        id="price"
        label={t.price}
        options={Object.keys(t.prices) as (keyof typeof t.prices)[]}
        names={t.prices}
        value={filters.price}
        onChange={(value) => change({ price: value })}
      />
      <OptionChips
        id="level"
        label={t.level}
        options={LEVELS}
        names={t.levels}
        value={filters.level}
        onChange={(value) => change({ level: value })}
      />
      <Checkbox
        label={t.connectionsOnly}
        checked={filters.connectionsOnly}
        testID="filter-connections"
        onChange={(checked) => change({ connectionsOnly: checked })}
      />
      <Button
        full
        size="lg"
        variant="secondary"
        label={t.show(filterEvents(events, filters).length)}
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
        onPress={() => change({ distance, price, level, connectionsOnly })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.xl },
});
