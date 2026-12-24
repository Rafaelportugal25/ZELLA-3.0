import { StyleSheet, View } from 'react-native';

import { space } from '@/theme';

import { Chip } from './Chip';
import { Text } from './Text';

interface OptionChipsProps<T extends string> {
  /** Start of the testID of each option. */
  id: string;
  label: string;
  options: readonly T[];
  names: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
  /** Same label as the text fields around it. */
  isField?: boolean;
}

/** One choice among a few, all in sight. Used in the filter sheets. */
export function OptionChips<T extends string>({
  id,
  label,
  options,
  names,
  value,
  onChange,
  isField = false,
}: OptionChipsProps<T>) {
  return (
    <View style={styles.group}>
      <Text variant="headline" style={isField ? styles.field : null}>
        {label}
      </Text>
      <View style={styles.chips}>
        {options.map((option) => (
          <Chip
            key={option}
            label={names[option]}
            selected={option === value}
            testID={`${id}-${option}`}
            onPress={() => onChange(option)}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.md },
  field: { fontSize: 14, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
