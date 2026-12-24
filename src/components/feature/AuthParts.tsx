import { StyleSheet, View } from 'react-native';

import { BrandMark, Button, GoogleMark, Text, useSheet } from '@/components/ui';
import { copy } from '@/lib/copy';
import { useSession } from '@/store/session';
import { space, useTheme } from '@/theme';

const t = copy.auth;

/** The device keeps one account. Asks before an action that would erase it. */
export function useReplaceAccountGuard() {
  const { openSheet } = useSheet();
  return (proceed: () => void) => {
    const { account, accountEmail } = useSession.getState();
    if (!account) return proceed();
    openSheet(<ReplaceAccount email={accountEmail ?? account.name} onConfirm={proceed} />, {
      title: t.replace.title,
    });
  };
}

function ReplaceAccount({ email, onConfirm }: { email: string; onConfirm: () => void }) {
  const { closeSheet } = useSheet();
  return (
    <View style={styles.sheet}>
      <Text color="muted">{t.replace.text(email)}</Text>
      <Button full variant="secondary" label={t.replace.cancel} onPress={() => closeSheet()} />
      <Button
        full
        variant="danger"
        label={t.replace.confirm}
        testID="replace-confirm"
        onPress={() => closeSheet(onConfirm)}
      />
    </View>
  );
}

export function LegalText({ kind }: { kind: 'terms' | 'privacy' }) {
  return (
    <View style={styles.sheet}>
      {t[kind].paragraphs.map((paragraph) => (
        <Text key={paragraph} color="muted">
          {paragraph}
        </Text>
      ))}
    </View>
  );
}

/** "ou", then the simulated Apple and Google buttons. */
export function ProviderButtons({
  onPress,
  disabled,
}: {
  onPress: (provider: 'apple' | 'google') => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  const rule = <View style={[styles.rule, { backgroundColor: colors.line }]} />;
  return (
    <View style={styles.providers}>
      <View style={styles.or}>
        {rule}
        <Text variant="callout" color="muted">
          {t.or}
        </Text>
        {rule}
      </View>
      {(['apple', 'google'] as const).map((provider) => (
        <Button
          key={provider}
          full
          variant="secondary"
          mark={provider === 'apple' ? <BrandMark brand="apple" size={18} /> : <GoogleMark />}
          label={t[provider]}
          disabled={disabled}
          testID={`auth-${provider}`}
          onPress={() => onPress(provider)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: space.lg },
  providers: { gap: space.md },
  or: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.xs },
  rule: { flex: 1, height: 1 },
});
