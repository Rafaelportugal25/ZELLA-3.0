import { Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { layout, space, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  testID?: string;
}

export function Checkbox({ label, checked, onChange, error, testID }: CheckboxProps) {
  const { colors } = useTheme();
  const border = error ? colors.badText : checked ? colors.brandFill : colors.muted;
  return (
    <View>
      <PressableScale
        onPress={() => onChange(!checked)}
        testID={testID}
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        aria-checked={checked}
        style={styles.row}
      >
        <View
          style={[
            styles.box,
            { borderColor: border, backgroundColor: checked ? colors.brandFill : undefined },
          ]}
        >
          {checked ? <Check size={16} color={colors.onFill} strokeWidth={3} /> : null}
        </View>
        <Text style={styles.label}>{label}</Text>
      </PressableScale>
      {error ? (
        <Text variant="caption" color="badText" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: layout.minTouch,
    paddingVertical: space.xs,
  },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, fontSize: 14, lineHeight: 20 },
});
