import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Children, Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { layout, radius, space, useTheme, type Palette } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

/** Rows in one block, with a thin line between them. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      {title ? (
        <Text variant="label" color="subtle" accessibilityRole="header" style={styles.heading}>
          {title}
        </Text>
      ) : null}
      <View style={[styles.group, { backgroundColor: colors.surface }]}>
        {Children.toArray(children).map((child, i) => (
          <Fragment key={i}>
            {i > 0 ? <View style={[styles.line, { backgroundColor: colors.line }]} /> : null}
            {child}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

interface ListRowProps {
  label: string;
  /** Second line. */
  text?: string;
  /** At the right, before the arrow. */
  value?: string;
  icon?: LucideIcon;
  /** In place of the icon, e.g. an avatar. */
  leading?: ReactNode;
  /** In place of the value and the arrow. */
  trailing?: ReactNode;
  color?: keyof Palette;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

export function ListRow({
  label,
  text,
  value,
  icon: Icon,
  leading,
  trailing,
  color = 'ink',
  onPress,
  accessibilityLabel = [label, text, value].filter(Boolean).join('. '),
  testID,
}: ListRowProps) {
  const { colors } = useTheme();
  const content = (
    <>
      {leading ?? (Icon ? <Icon size={20} color={colors[color]} strokeWidth={1.75} /> : null)}
      <View style={styles.text}>
        <Text color={color} style={styles.label}>
          {label}
        </Text>
        {text ? (
          <Text variant="callout" color="muted">
            {text}
          </Text>
        ) : null}
      </View>
      {trailing ?? (
        <>
          {value ? (
            <Text variant="callout" color="muted" align="right" style={styles.value}>
              {value}
            </Text>
          ) : null}
          {onPress ? <ChevronRight size={18} color={colors.subtle} strokeWidth={2} /> : null}
        </>
      )}
    </>
  );
  return onPress ? (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={styles.row}
    >
      {content}
    </PressableScale>
  ) : (
    <View testID={testID} style={styles.row}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: space.sm },
  heading: { paddingHorizontal: space.lg },
  group: { borderRadius: radius.lg, overflow: 'hidden' },
  line: { height: 1, marginLeft: space.lg },
  row: {
    minHeight: layout.minTouch + space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  text: { flex: 1, gap: 2 },
  label: { fontSize: 16 },
  value: { flexShrink: 1, fontVariant: ['tabular-nums'] },
});
