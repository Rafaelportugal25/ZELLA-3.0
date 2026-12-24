import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, PressableScale, Text } from '@/components/ui';
import { layout, space, useTheme } from '@/theme';

/** A titled block of settings, with a line between them. */
export function Group({
  title,
  note,
  children,
}: {
  title?: string;
  note?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.group}>
      {title ? (
        <Text variant="label" color="subtle" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <Card style={styles.card}>
        {Children.toArray(children).map((child, i) => (
          <View key={i} style={i > 0 ? [styles.line, { borderTopColor: colors.line }] : null}>
            {child}
          </View>
        ))}
      </Card>
      {note ? (
        <Text variant="callout" color="muted">
          {note}
        </Text>
      ) : null}
    </View>
  );
}

interface SettingRowProps {
  icon: LucideIcon;
  label: string;
  /** What it is now, e.g. "Whoop". */
  value?: string;
  onPress: () => void;
  testID: string;
  /** Does something here, instead of leading to another place. */
  isAction?: boolean;
}

/** Leads to a screen or opens a sheet. */
export function SettingRow({
  icon: Icon,
  label,
  value,
  onPress,
  testID,
  isAction = false,
}: SettingRowProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={value ? `${label}. ${value}` : label}
      testID={testID}
      style={styles.row}
    >
      <Icon size={20} color={colors.ink} strokeWidth={1.75} />
      <Text variant="headline" style={styles.label}>
        {label}
      </Text>
      {value ? (
        <Text variant="callout" color="muted" numberOfLines={1} style={styles.value}>
          {value}
        </Text>
      ) : null}
      {isAction ? null : <ChevronRight size={18} color={colors.muted} strokeWidth={1.75} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  group: { gap: space.sm },
  card: { paddingVertical: space.xs },
  line: { borderTopWidth: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch + space.md,
  },
  label: { flex: 1 },
  value: { flexShrink: 1, maxWidth: 150 },
});
