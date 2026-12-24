import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { OpenMark } from './PhotoCard';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface QuickItem {
  id: string;
  icon: LucideIcon;
  title: string;
  /** Says what is waiting there. */
  note?: string;
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

interface QuickGridProps {
  items: QuickItem[];
  /** The block that stands out, in the color of the text. One at most. */
  featured?: string;
  /** Start of the testID of each block. */
  id: string;
}

/** Shortcuts, two by two. */
export function QuickGrid({ items, featured, id }: QuickGridProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.grid}>
      {items.map(({ icon: Icon, ...item }) => {
        const inverted = item.id === featured;
        return (
          <PressableScale
            key={item.id}
            onPress={item.onPress}
            disabled={item.disabled}
            testID={`${id}-${item.id}`}
            accessibilityLabel={
              item.accessibilityLabel ?? [item.title, item.note].filter(Boolean).join('. ')
            }
            style={[
              styles.block,
              { backgroundColor: inverted ? colors.ink : colors.surface },
              item.disabled ? styles.disabled : null,
            ]}
          >
            <View style={styles.head}>
              <Icon size={22} color={inverted ? colors.bg : colors.ink} strokeWidth={1.75} />
              <OpenMark size={32} inverted={inverted} />
            </View>
            <View>
              <Text
                variant="headline"
                color={inverted ? 'bg' : 'ink'}
                numberOfLines={2}
                style={styles.title}
              >
                {item.title}
              </Text>
              {item.note ? (
                <Text
                  variant="callout"
                  color={inverted ? 'bg' : 'muted'}
                  numberOfLines={1}
                  style={inverted ? styles.note : null}
                >
                  {item.note}
                </Text>
              ) : null}
            </View>
          </PressableScale>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  block: {
    flexBasis: '40%',
    flexGrow: 1,
    minHeight: 116,
    padding: space.lg,
    gap: space.lg,
    justifyContent: 'space-between',
    borderRadius: radius.lg,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  title: { fontSize: 15, lineHeight: 20 },
  note: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
});
