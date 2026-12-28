import { Eye, EyeOff, X, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import {
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
} from 'react-native';

import { copy } from '@/lib/copy';
import { layout, radius, space, typography, useTheme } from '@/theme';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style' | 'secureTextEntry'> {
  label: string;
  error?: string;
  icon?: LucideIcon;
  /** Password field, with a button to show what was typed. */
  secure?: boolean;
  /** Adds a button that empties the field while there is text. */
  onClear?: () => void;
  /** Unit after the value, e.g. "km". */
  suffix?: string;
  /** Leaves the label to screen readers only, when something above already says it. */
  hideLabel?: boolean;
  /** Label inside the field: it moves up when there is text. For the account forms. */
  floating?: boolean;
  /** Red border without a message of its own. */
  invalid?: boolean;
  inputStyle?: StyleProp<TextStyle>;
}

export function TextField({
  label,
  error,
  icon: Icon,
  secure = false,
  suffix,
  onClear,
  hideLabel = false,
  floating = false,
  invalid = Boolean(error),
  inputStyle,
  multiline = false,
  onFocus,
  onBlur,
  ...input
}: TextFieldProps) {
  const { colors, isDark } = useTheme();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const isUp = focused || Boolean(input.value);
  const Toggle = visible ? EyeOff : Eye;

  return (
    <View style={styles.root}>
      {hideLabel || floating ? null : (
        <Text variant="headline" style={styles.label}>
          {label}
        </Text>
      )}
      <View
        style={[
          styles.field,
          multiline ? styles.tall : null,
          floating ? styles.floating : null,
          suffix ? styles.withUnit : null,
          {
            backgroundColor: floating ? colors.surface2 : colors.surface,
            borderColor: invalid
              ? colors.danger
              : focused
                ? colors.blue
                : floating
                  ? 'transparent'
                  : colors.line,
          },
        ]}
      >
        {Icon ? <Icon size={20} color={colors.muted} strokeWidth={1.75} /> : null}
        {floating ? (
          <Text
            aria-hidden
            color="muted"
            maxFontSizeMultiplier={1.2}
            style={[
              styles.inner,
              { left: Icon ? 48 : space.lg },
              isUp ? styles.innerUp : styles.innerDown,
            ]}
          >
            {label}
          </Text>
        ) : null}
        <TextInput
          accessibilityLabel={label}
          aria-invalid={invalid}
          placeholderTextColor={colors.muted}
          keyboardAppearance={isDark ? 'dark' : 'light'}
          selectionColor={colors.blue}
          {...input}
          placeholder={floating && !isUp ? undefined : input.placeholder}
          multiline={multiline}
          secureTextEntry={secure && !visible}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            typography.body,
            styles.input,
            multiline ? styles.multiline : null,
            floating ? styles.lowered : null,
            suffix ? styles.beforeUnit : null,
            { color: colors.ink },
            inputStyle,
          ]}
        />
        {suffix ? (
          <Text variant="callout" color="muted" aria-hidden style={styles.suffix}>
            {suffix}
          </Text>
        ) : null}
        {onClear && input.value ? (
          <PressableScale
            onPress={onClear}
            hapticFeedback={false}
            accessibilityLabel={copy.common.clear}
            testID={input.testID ? `${input.testID}-clear` : undefined}
            style={styles.toggle}
          >
            <X size={20} color={colors.muted} strokeWidth={1.75} />
          </PressableScale>
        ) : null}
        {secure ? (
          <PressableScale
            onPress={() => setVisible((now) => !now)}
            hapticFeedback={false}
            accessibilityLabel={visible ? copy.auth.hidePassword : copy.auth.showPassword}
            style={styles.toggle}
          >
            <Toggle size={20} color={colors.muted} strokeWidth={1.75} />
          </PressableScale>
        ) : null}
      </View>
      {error ? (
        <Text variant="callout" color="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  label: { fontSize: 14, lineHeight: 18 },
  field: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingLeft: space.lg,
    borderRadius: radius.md,
    borderWidth: 1.5,
    overflow: 'hidden',
  },
  tall: { height: 116 },
  floating: { height: 60 },
  inner: { position: 'absolute', pointerEvents: 'none' },
  innerUp: { top: 9, fontSize: 12, lineHeight: 16 },
  innerDown: { top: 17, fontSize: 16, lineHeight: 22 },
  lowered: { paddingTop: 18 },
  suffix: { paddingRight: space.md },
  // Three of them share a row, and the number must fit.
  withUnit: { paddingLeft: space.md, gap: space.xs },
  beforeUnit: { paddingRight: 0 },
  // Here the line height matters, and there is no centering to break.
  multiline: { paddingVertical: space.md, lineHeight: 22, textAlignVertical: 'top' },
  // No line height: iOS would push the text off center.
  input: {
    flex: 1,
    // Browsers give inputs a minimum width that would push the icons out.
    minWidth: 0,
    height: '100%',
    paddingRight: space.lg,
    lineHeight: undefined,
    fontSize: 16,
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  toggle: {
    width: layout.minTouch,
    height: layout.minTouch,
    marginRight: space.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
