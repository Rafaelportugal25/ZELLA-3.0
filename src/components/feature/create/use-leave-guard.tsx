import { useEffect, useEffectEvent } from 'react';
import { BackHandler, Platform, StyleSheet, View } from 'react-native';

import { Button, Text, useSheet } from '@/components/ui';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { space } from '@/theme';

const t = copy.editor;

export interface Confirm {
  title: string;
  text: string;
  /** Does it. Red, unless `isSafe`. */
  action: string;
  cancel: string;
  onConfirm: () => void;
  /** Nothing is lost: the action is what the person came for. */
  isSafe?: boolean;
  /** Runs when the question goes away, whatever the answer. */
  onClosed?: () => void;
}

/** Asks before something is lost. */
export function useConfirm() {
  const { openSheet, closeSheet } = useSheet();
  return ({ title, text, action, cancel, onConfirm, onClosed, isSafe }: Confirm) =>
    openSheet(
      <View style={styles.sheet}>
        <Text color="muted">{text}</Text>
        {isSafe ? (
          <Button
            full
            size="lg"
            label={action}
            testID="confirm"
            onPress={() => closeSheet(onConfirm)}
          />
        ) : null}
        <Button full size="lg" variant="secondary" label={cancel} onPress={() => closeSheet()} />
        {isSafe ? null : (
          <Button
            full
            size="lg"
            variant="danger"
            label={action}
            testID="confirm"
            onPress={() => closeSheet(onConfirm)}
          />
        )}
      </View>,
      { title, onClosed },
    );
}

/** Back button of an editor: asks first when there is something to lose. */
export function useLeaveGuard(dirty: boolean) {
  const goBack = useGoBack();
  const confirm = useConfirm();
  const leave = () =>
    dirty
      ? confirm({
          title: t.leaveTitle,
          text: t.leaveText,
          action: t.leave,
          cancel: t.stay,
          onConfirm: goBack,
        })
      : goBack();

  const onHardwareBack = useEffectEvent(() => {
    leave();
    return true;
  });
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => onHardwareBack());
    return () => listener.remove();
  }, []);
  return leave;
}

const styles = StyleSheet.create({ sheet: { gap: space.md } });
