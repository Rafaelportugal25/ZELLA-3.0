import { ArrowUp } from 'lucide-react-native';
import type { Ref } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputInstance,
  type ViewStyle,
} from 'react-native';

import { radius, space, typography, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';

interface SendFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  onSend: () => void;
  /** Whether there is something to send now. */
  ready: boolean;
  placeholder: string;
  sendLabel: string;
  /** Gives `<testID>-input` and `<testID>-send`. */
  testID: string;
  inputRef?: Ref<TextInputInstance>;
  onFocus?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** One line of text with a round send button, for comments and conversations. */
export function SendField({
  value,
  onChangeText,
  onSend,
  ready,
  placeholder,
  sendLabel,
  testID,
  inputRef,
  onFocus,
  style,
}: SendFieldProps) {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={[styles.field, { backgroundColor: colors.surface, borderColor: colors.line }, style]}
    >
      <TextInput
        ref={inputRef}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        accessibilityLabel={placeholder}
        keyboardAppearance={isDark ? 'dark' : 'light'}
        selectionColor={colors.brand}
        maxLength={500}
        returnKeyType="send"
        onFocus={onFocus}
        onSubmitEditing={onSend}
        submitBehavior="submit"
        testID={`${testID}-input`}
        style={[typography.body, styles.input, { color: colors.ink }]}
      />
      <PressableScale
        onPress={onSend}
        disabled={!ready}
        accessibilityLabel={sendLabel}
        accessibilityState={{ disabled: !ready }}
        hitSlop={4}
        testID={`${testID}-send`}
        style={[styles.send, { backgroundColor: ready ? colors.brandFill : colors.track }]}
      >
        <ArrowUp size={20} color={ready ? colors.onFill : colors.muted} strokeWidth={2} />
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    paddingLeft: space.lg,
    paddingRight: 5,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  input: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    lineHeight: undefined,
    fontSize: 16,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
