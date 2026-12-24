import { Check, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface OptionCardProps {
  title: string;
  text?: string;
  icon?: LucideIcon;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

/** One answer of a single-choice question. */
export function OptionCard({
  title,
  text,
  icon: Icon,
  selected,
  onPress,
  testID,
}: OptionCardProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={text ? `${title}. ${text}` : title}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      style={[
        styles.card,
        {
          backgroundColor: selected ? colors.surfaceRaised : colors.surface,
          borderColor: selected ? colors.brand : colors.line,
        },
      ]}
    >
      {Icon ? (
        <Icon size={22} strokeWidth={1.75} color={selected ? colors.brandText : colors.muted} />
      ) : null}
      <View style={styles.body}>
        <Text variant="h3">{title}</Text>
        {text ? (
          <Text color="muted" style={styles.text}>
            {text}
          </Text>
        ) : null}
      </View>
      <View
        style={[
          styles.mark,
          {
            borderColor: selected ? colors.brandFill : colors.muted,
            backgroundColor: selected ? colors.brandFill : undefined,
          },
        ]}
      >
        {selected ? <Check size={14} color={colors.onFill} strokeWidth={3} /> : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    minHeight: 60,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.card,
    borderWidth: 1.5,
  },
  body: { flex: 1 },
  text: { fontSize: 14, lineHeight: 20 },
  mark: {
    width: 22,
    height: 22,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
