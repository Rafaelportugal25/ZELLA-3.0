import { Lock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { useDeleteAccount, useEnter } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';
import { space } from '@/theme';

const t = copy.settings.deletion;

/** Asks for the password, so that a borrowed phone cannot erase an account. */
export default function DeleteAccountScreen() {
  const goBack = useGoBack('/settings');
  const enter = useEnter();
  const { showToast } = useToast();
  const { mutateAsync: erase, isPending } = useDeleteAccount();
  const [password, setPassword] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  return (
    <Screen
      name="delete-account"
      header={{ title: t.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      <Text>{t.text}</Text>
      <Text color="muted">{t.hint}</Text>
      <TextField
        floating
        secure
        label={t.password}
        icon={Lock}
        placeholder={t.passwordPlaceholder}
        value={password}
        onChangeText={(text) => {
          setIsWrong(false);
          setPassword(text);
        }}
        error={isWrong ? copy.auth.newPassword.wrong : undefined}
        autoCapitalize="none"
        autoComplete="current-password"
        testID="delete-password"
      />
      <Text variant="callout" color="muted">
        {t.provider}
      </Text>
      <Button full size="lg" variant="secondary" label={t.cancel} onPress={goBack} />
      <Button
        full
        size="lg"
        variant="danger"
        label={t.action}
        loading={isPending}
        testID="delete-confirm"
        onPress={() =>
          // Not in the options of the mutation: they are skipped, as this screen goes away first.
          void erase(password).then(
            () => {
              enter('/welcome');
              showToast(t.done);
            },
            (error: unknown) =>
              isServiceError(error, 'invalid_credentials')
                ? setIsWrong(true)
                : showToast(errorText(error), 'error'),
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
