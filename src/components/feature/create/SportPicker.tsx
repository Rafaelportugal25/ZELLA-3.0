import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ChipGroup } from '@/components/ui';
import { sportList } from '@/data/sports';
import { copy } from '@/lib/copy';
import { layout } from '@/theme';
import type { SportId } from '@/types/models';

interface SportPickerProps {
  value: SportId;
  onChange: (sport: SportId) => void;
  /** Sports of the person, shown first. */
  mine: readonly SportId[];
}

/** One sport, in a row that runs edge to edge. */
export function SportPicker({ value, onChange, mine }: SportPickerProps) {
  // The order is decided once, so chips do not move under the finger.
  const [options] = useState(() => {
    const first = [...new Set([value, ...mine])];
    const rank = (id: SportId) => (first.includes(id) ? first.indexOf(id) : first.length);
    return [...sportList]
      .sort((a, b) => rank(a.id) - rank(b.id))
      .map(({ id, name, icon }) => ({ value: id, label: name, icon }));
  });
  return (
    <ChipGroup
      options={options}
      value={[value]}
      onToggle={onChange}
      accessibilityLabel={copy.editor.sport}
      style={styles.row}
      contentStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  row: { marginHorizontal: -layout.gutter },
  content: { paddingHorizontal: layout.gutter },
});
