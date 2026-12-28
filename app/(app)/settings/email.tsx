import { Redirect } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { CodeField } from '@/components/feature/settings/Factor';
import { useCaptcha } from '@/components/feature/Captcha';
import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { useAccountEmail, useChangeEmail, useFactor, useIsReal } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { formErrors, NewEmailForm } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError } from '@/services';
import { space } from '@/theme';

const t = copy.auth.newEmail;

export default function ChangeEmailScreen() {
  // The demo has no e-mail.
  if (!useIsReal()) return <Redirect href="/settings" />;
  return <ChangeEmail />;
}

function ChangeEmail() {
  const goBack = useGoBack('/settings');
  const { showToast } = useToast();
  const { mutate: change, isPending, variables, isSuccess } = useChangeEmail();
  const captcha = useCaptcha();
  const old = useAccountEmail() ?? '';
  const [values, setValues] = useState({ email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const hasFactor = useFactor().data === 'ready';
  const [code, setCode] = useState('');
  const [isWrong, setIsWrong] = useState(false);
  const errors = submitted ? formErrors(NewEmailForm, values) : {};
  const isSame = values.email.trim().toLowerCase() === old.toLowerCase();

  const type = (field: keyof typeof values) => (text: string) => {
    setIsWrong(false);
    setValues((now) => ({ ...now, [field]: text }));
  };
  const submit = () => {
    setSubmitted(true);
    const form = NewEmailForm.safeParse(values);
    if (!form.success || isSame || isPending || !captcha.ready) return;
    if (hasFactor && code.length !== 6) return;
    change(
      {
        email: form.data.email,
        current: form.data.password,
        captcha: captcha.token,
        code: code || undefined,
      },
      {
        onSettled: captcha.renew,
        onError: (error) =>
          isServiceError(error, 'invalid_credentials')
            ? setIsWrong(true)
            : showToast(errorText(error), 'error'),
      },
    );
  };

  return (
    <Screen
      name="new-email"
      header={{ title: isSuccess ? t.sentTitle : t.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      {isSuccess ? (
        <>
          <Text testID="email-sent">{t.sent(old, variables.email)}</Text>
          <Button full size="lg" label={t.back} testID="email-back" onPress={goBack} />
        </>
      ) : (
        <>
          <Text color="muted">{t.text(old)}</Text>
          <TextField
            floating
            label={t.next}
            icon={Mail}
            placeholder={copy.auth.emailPlaceholder}
            value={values.email}
            onChangeText={type('email')}
            error={errors.email ?? (submitted && isSame ? t.same : undefined)}
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            testID="email-next"
          />
          <TextField
            floating
            secure
            label={t.current}
            icon={Lock}
            placeholder={t.currentPlaceholder}
            value={values.password}
            onChangeText={type('password')}
            error={isWrong ? t.wrong : errors.password}
            autoCapitalize="none"
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={submit}
            testID="email-password"
          />
          {hasFactor ? (
            <CodeField value={code} onChange={setCode} isWrong={submitted && code.length !== 6} />
          ) : null}
          {captcha.widget}
          <Button
            full
            variant="primary"
            size="lg"
            label={t.send}
            loading={isPending}
            testID="email-submit"
            onPress={submit}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
