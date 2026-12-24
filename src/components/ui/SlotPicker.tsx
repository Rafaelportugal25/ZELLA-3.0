import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface Slot {
  id: string;
  title: string;
  /** Below the title, e.g. the last day of a price. */
  note?: string;
  /** At the end, e.g. the price. */
  value?: string;
  disabled?: boolean;
}

interface SlotPickerProps {
  slots: Slot[];
  value: string | null;
  onChange: (id: string) => void;
  accessibilityLabel: string;
  /** Cards for prices, a grid for courts and heats, pills for hours. */
  shape?: 'cards' | 'grid' | 'pills';
  testID?: string;
}

/** One choice among a few: a lot, an hour, a court. The chosen one is blue. */
export function SlotPicker({
  slots,
  value,
  onChange,
  accessibilityLabel,
  shape = 'cards',
  testID = 'slot',
}: SlotPickerProps) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={shape === 'cards' ? styles.cards : styles.wrap}
    >
      {slots.map(({ id, title, note, value: amount, disabled }) => {
        const selected = id === value;
        const filled = selected && shape === 'pills';
        return (
          <PressableScale
            key={id}
            onPress={() => onChange(id)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityLabel={[title, note, amount].filter(Boolean).join(', ')}
            accessibilityState={{ checked: selected, disabled }}
            aria-checked={selected}
            testID={`${testID}-${id}`}
            style={[
              shape === 'cards' ? styles.card : shape === 'grid' ? styles.cell : styles.pill,
              {
                backgroundColor: filled
                  ? colors.blue
                  : selected
                    ? colors.blueSoft
                    : colors.surface2,
                borderColor: selected ? colors.blue : 'transparent',
              },
              disabled ? styles.disabled : null,
            ]}
          >
            <View style={shape === 'cards' ? styles.text : null}>
              <Text variant="headline" color={filled ? 'onBlue' : 'ink'} style={styles.title}>
                {title}
              </Text>
              {note ? (
                <Text variant="callout" color={filled ? 'onBlue' : 'muted'}>
                  {note}
                </Text>
              ) : null}
            </View>
            {amount ? <Text variant="metricSm">{amount}</Text> : null}
            {selected && shape === 'grid' ? (
              <View style={[styles.check, { backgroundColor: colors.blue }]}>
                <Check size={12} color={colors.onBlue} strokeWidth={3} />
              </View>
            ) : null}
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.md,
    borderWidth: 2,
  },
  cell: {
    flexBasis: '30%',
    flexGrow: 1,
    minHeight: 84,
    justifyContent: 'flex-end',
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 2,
  },
  pill: {
    height: 44,
    justifyContent: 'center',
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 2,
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 15, lineHeight: 20 },
  check: {
    position: 'absolute',
    top: space.sm,
    right: space.sm,
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
});
