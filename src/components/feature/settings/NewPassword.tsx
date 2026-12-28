import { Lock } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { CodeField } from '@/components/feature/settings/Factor';
import { useCaptcha } from '@/components/feature/Captcha';
import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { useChangePassword, useFactor } from '@/hooks/use-auth';
import { formErrors, NewPasswordForm } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';
import { space } from '@/theme';

const t = copy.auth.newPassword;

/** After a recovery link there is no current password to ask for. */
export function NewPassword({
  asksCurrent,
  onBack,
  onDone,
}: {
  asksCurrent: boolean;
  onBack: () => void;
  onDone: () => void;
}) {
  const { showToast } = useToast();
  const { mutate: change, isPending } = useChangePassword();
  const captcha = useCaptcha();
  const [values, setValues] = useState({ current: '', next: '', repeat: '' });
  const [submitted, setSubmitted] = useState(false);
  // A recovery link already asked for the code on the way in.
  const hasFactor = useFactor(asksCurrent).data === 'ready';
  const [code, setCode] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const errors = submitted ? formErrors(NewPasswordForm, values) : {};
  const missing = submitted && asksCurrent && values.current === '';

  const type = (field: keyof typeof values) => (text: string) => {
    setIsWrong(false);
    setValues((now) => ({ ...now, [field]: text }));
  };
  const submit = () => {
    setSubmitted(true);
    const form = NewPasswordForm.safeParse(values);
    if (asksCurrent && !captcha.ready) return;
    if (!form.success || isPending || (asksCurrent && values.current === '')) return;
    if (hasFactor && code.length !== 6) return;
    change(
      {
        next: values.next,
        current: asksCurrent ? values.current : undefined,
        captcha: captcha.token,
        code: code || undefined,
      },
      {
        onSettled: captcha.renew,
        onSuccess: () => {
          showToast(t.saved);
          onDone();
        },
        onError: (error) =>
          isServiceError(error, 'invalid_credentials')
            ? setIsWrong(true)
            : showToast(errorText(error), 'error'),
      },
    );
  };

  return (
    <Screen name="new-password" header={{ title: t.title, onBack }} contentStyle={styles.page}>
      <Text color="muted">{t.text}</Text>
      {asksCurrent ? (
        <TextField
          floating
          secure
          label={t.current}
          icon={Lock}
          placeholder={t.currentPlaceholder}
          value={values.current}
          onChangeText={type('current')}
          error={isWrong ? t.wrong : missing ? copy.auth.errors.passwordEmpty : undefined}
          autoCapitalize="none"
          autoComplete="current-password"
          testID="password-current"
        />
      ) : null}
      <TextField
        floating
        secure
        label={t.next}
        icon={Lock}
        placeholder={copy.auth.passwordPlaceholder}
        value={values.next}
        onChangeText={type('next')}
        error={errors.next}
        autoCapitalize="none"
        autoComplete="new-password"
        testID="password-next"
      />
      <TextField
        floating
        secure
        label={t.repeat}
        icon={Lock}
        placeholder={t.repeatPlaceholder}
        value={values.repeat}
        onChangeText={type('repeat')}
        error={errors.repeat}
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={submit}
        testID="password-repeat"
      />
      {hasFactor ? (
        <CodeField value={code} onChange={setCode} isWrong={submitted && code.length !== 6} />
      ) : null}
      {asksCurrent ? captcha.widget : null}
      <Button
        full
        variant="primary"
        size="lg"
        label={t.save}
        loading={isPending}
        testID="password-submit"
        onPress={submit}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
