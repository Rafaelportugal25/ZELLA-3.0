import { useRouter } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ProviderButtons, useReplaceAccountGuard } from '@/components/feature/AuthParts';
import { useCaptcha } from '@/components/feature/Captcha';
import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { BACKEND_ENABLED } from '@/config/backend';
import { useEnter, useSignIn, useSignInWithProvider } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { formErrors, LoginForm } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { isServiceError, type SignInResult } from '@/services';
import { space } from '@/theme';

const t = copy.auth;

export default function LoginScreen() {
  const router = useRouter();
  const goBack = useGoBack('/welcome');
  const enter = useEnter();
  const guard = useReplaceAccountGuard();
  const { showToast } = useToast();
  const signIn = useSignIn();
  const provider = useSignInWithProvider();
  const captcha = useCaptcha();
  const [values, setValues] = useState({ email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [wrong, setWrong] = useState(false);

  const errors = submitted ? formErrors(LoginForm, values) : {};
  const busy = signIn.isPending || provider.isPending;
  const change = (field: keyof typeof values) => (text: string) => {
    setNotFound(false);
    setWrong(false);
    setValues((now) => ({ ...now, [field]: text }));
  };

  const onSuccess = (result: SignInResult | null) => {
    // Closed the page of the provider, or left for it.
    if (!result) return;
    const { isDemo, onboarded } = result;
    if (isDemo) showToast(t.enteredDemo);
    // The index route knows where a half-finished onboarding stopped.
    enter(onboarded ? '/home' : '/');
  };
  const submit = () => {
    setSubmitted(true);
    const form = LoginForm.safeParse(values);
    if (!form.success || busy || !captcha.ready) return;
    signIn.mutate(
      { ...form.data, captcha: captcha.token },
      {
        onSuccess,
        onError: (error) => {
          captcha.renew();
          if (isServiceError(error, 'not_found')) return setNotFound(true);
          if (isServiceError(error, 'invalid_credentials')) return setWrong(true);
          if (isServiceError(error, 'email_not_confirmed')) {
            return router.push({
              pathname: '/confirm',
              params: { email: form.data.email, from: 'login' },
            });
          }
          showToast(errorText(error), 'error');
        },
      },
    );
  };

  return (
    <Screen
      name="login"
      header={{ title: t.loginTitle, onBack: goBack }}
      contentStyle={styles.page}
    >
      {BACKEND_ENABLED ? null : <Text color="muted">{t.demoNote}</Text>}
      <TextField
        floating
        label={t.email}
        icon={Mail}
        placeholder={t.emailPlaceholder}
        value={values.email}
        onChangeText={change('email')}
        error={errors.email ?? (notFound ? t.errors.notFound : undefined)}
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="next"
        testID="login-email"
      />
      <TextField
        floating
        secure
        label={t.password}
        icon={Lock}
        placeholder={t.loginPasswordPlaceholder}
        value={values.password}
        onChangeText={change('password')}
        // Never says which of the two is wrong.
        error={errors.password ?? (wrong ? copy.errors.invalid_credentials : undefined)}
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
        testID="login-password"
      />
      {captcha.widget}
      <Button
        variant="primary"
        full
        size="lg"
        label={t.login}
        loading={signIn.isPending}
        disabled={provider.isPending || !captcha.ready}
        testID="login-submit"
        onPress={submit}
      />
      <ProviderButtons
        disabled={busy}
        onPress={(id) =>
          guard(() =>
            provider.mutate(id, {
              onSuccess,
              onError: (error) => showToast(errorText(error), 'error'),
            }),
          )
        }
      />
      {BACKEND_ENABLED ? (
        <Button
          variant="ghost"
          label={t.forgot.link}
          testID="login-forgot"
          style={styles.center}
          onPress={() => router.push({ pathname: '/forgot', params: { email: values.email } })}
        />
      ) : null}
      <Button
        variant="ghost"
        label={t.noAccount}
        style={styles.center}
        onPress={() => router.replace('/signup')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingBottom: space.xxxl },
  center: { alignSelf: 'center' },
});
