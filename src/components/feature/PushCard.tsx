import { BellRing } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Button, Text, useToast } from '@/components/ui';
import { useAskPush, usePushState } from '@/hooks/use-push';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { radius, space, useTheme } from '@/theme';

const t = copy.push;

/** Explains before the phone asks: the system only lets the question be made once. */
export function PushCard() {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutate: ask, isPending } = useAskPush();
  if (usePushState() !== 'off') return null;
  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}
      testID="push-card"
    >
      <BellRing size={20} color={colors.ink} strokeWidth={1.75} />
      <View style={styles.text}>
        <Text variant="headline">{t.title}</Text>
        <Text variant="callout" color="muted">
          {t.text}
        </Text>
        <Button
          size="sm"
          variant="secondary"
          label={t.turnOn}
          loading={isPending}
          testID="push-on"
          onPress={() =>
            ask(undefined, {
              onSuccess: (state) => showToast(state === 'on' ? t.isOn : t.isOff),
              onError: (error) => showToast(errorText(error), 'error'),
            })
          }
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  text: { flex: 1, gap: space.sm, alignItems: 'flex-start' },
});
