import type { LucideIcon } from 'lucide-react-native';
import { useRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  type ScrollViewInstance,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  icon?: LucideIcon;
  testID?: string;
}

export function Chip({
  label,
  onPress,
  selected = false,
  disabled,
  icon: Icon,
  testID,
}: ChipProps) {
  const { colors } = useTheme();
  const tone = selected ? 'onSolid' : 'ink';
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      hitSlop={{ top: 4, bottom: 4 }}
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: Boolean(disabled) }}
      aria-pressed={selected}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.solid : colors.surface,
          borderColor: selected ? colors.solid : colors.line,
        },
        disabled ? styles.disabled : null,
      ]}
    >
      {Icon ? <Icon size={16} color={colors[tone]} strokeWidth={1.75} /> : null}
      <Text variant="h3" color={tone} style={styles.label}>
        {label}
      </Text>
    </PressableScale>
  );
}

export interface ChipOption<T extends string> {
  value: T;
  label: string;
  icon?: LucideIcon;
}

interface ChipGroupProps<T extends string> {
  options: readonly ChipOption<T>[];
  /** Selected values. Pass one item for single choice. */
  value: readonly T[];
  onToggle: (value: T) => void;
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

const PEEK = 72;

/** Horizontal row of filters. The parent owns the selection. */
export function ChipGroup<T extends string>({
  options,
  value,
  onToggle,
  accessibilityLabel,
  style,
  contentStyle,
}: ChipGroupProps<T>) {
  const row = useRef<ScrollViewInstance>(null);
  const starts = useRef<Partial<Record<T, number>>>({});
  const choose = (option: T) => {
    onToggle(option);
    // Leaves part of the neighbour in sight, so the row never looks like it ends in the choice.
    const start = starts.current[option] ?? 0;
    if (value.length === 1) row.current?.scrollTo({ x: Math.max(0, start - PEEK), animated: true });
  };
  return (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel={accessibilityLabel}
      style={[styles.scroll, style]}
      contentContainerStyle={[styles.group, contentStyle]}
    >
      {options.map((option) => (
        <View
          key={option.value}
          onLayout={({ nativeEvent }) => {
            starts.current[option.value] = nativeEvent.layout.x;
          }}
        >
          <Chip
            label={option.label}
            icon={option.icon}
            selected={value.includes(option.value)}
            testID={`chip-${option.value}`}
            onPress={() => choose(option.value)}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 38,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  label: { fontSize: 14, lineHeight: 18 },
  disabled: { opacity: 0.4 },
  scroll: { flexGrow: 0 },
  group: { gap: space.sm, paddingVertical: space.xs },
});
