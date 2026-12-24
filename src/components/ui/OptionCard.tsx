import { Check, type LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { Photo } from './Photo';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface OptionCardProps {
  title: string;
  text?: string;
  icon?: LucideIcon;
  /** Small black and white photo in place of the icon. */
  photo?: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}

/** One answer of a single-choice question. */
export function OptionCard({
  title,
  text,
  icon: Icon,
  photo,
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
          backgroundColor: selected ? colors.surface2 : colors.surface,
          borderColor: selected ? colors.blue : 'transparent',
        },
      ]}
    >
      {photo ? (
        <View style={styles.photo}>
          <Photo seed={photo} bw />
        </View>
      ) : Icon ? (
        <Icon size={22} strokeWidth={1.75} color={selected ? colors.blueText : colors.muted} />
      ) : null}
      <View style={styles.body}>
        <Text variant="headline">{title}</Text>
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
            borderColor: selected ? colors.blue : colors.muted,
            backgroundColor: selected ? colors.blue : undefined,
          },
        ]}
      >
        {selected ? <Check size={14} color={colors.onBlue} strokeWidth={3} /> : null}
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
    borderRadius: radius.lg,
    borderWidth: 2,
  },
  photo: {
    width: 56,
    height: 56,
    borderRadius: radius.sm,
    overflow: 'hidden',
    marginLeft: -space.xs,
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
