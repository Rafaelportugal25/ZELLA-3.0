import { useLocalSearchParams } from 'expo-router';
import { Mail } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { useCaptcha } from '@/components/feature/Captcha';
import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { useRequestPasswordReset } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { EmailForm, formErrors } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { space } from '@/theme';

const t = copy.auth.forgot;

export default function ForgotScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/login');
  const { showToast } = useToast();
  const { mutate: request, isPending, isSuccess } = useRequestPasswordReset();
  const captcha = useCaptcha();
  const typed = useLocalSearchParams<{ email?: string }>().email ?? '';
  const [email, setEmail] = useState(typed);
  const [submitted, setSubmitted] = useState(false);

  const submit = () => {
    setSubmitted(true);
    const form = EmailForm.safeParse({ email });
    if (!form.success || isPending || !captcha.ready) return;
    request(
      { email: form.data.email, captcha: captcha.token },
      {
        onError: (error) => showToast(errorText(error), 'error'),
        onSettled: captcha.renew,
      },
    );
  };

  return (
    <Screen
      name="forgot"
      header={{ title: isSuccess ? t.sentTitle : t.title, onBack: goBack }}
      contentStyle={styles.page}
    >
      {isSuccess ? (
        <>
          {/* The same words whether the account exists or not. */}
          <Text testID="forgot-sent">{t.sent(email.trim())}</Text>
          <Button full size="lg" label={t.back} onPress={() => router.dismissTo('/login')} />
        </>
      ) : (
        <>
          <Text color="muted">{t.text}</Text>
          <TextField
            floating
            label={copy.auth.email}
            icon={Mail}
            placeholder={copy.auth.emailPlaceholder}
            value={email}
            onChangeText={setEmail}
            error={submitted ? formErrors(EmailForm, { email }).email : undefined}
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            returnKeyType="send"
            onSubmitEditing={submit}
            testID="forgot-email"
          />
          {captcha.widget}
          <Button
            full
            variant="primary"
            size="lg"
            label={t.send}
            loading={isPending}
            disabled={!captcha.ready}
            testID="forgot-submit"
            onPress={submit}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
