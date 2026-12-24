import { useRouter } from 'expo-router';
import { Lock, Mail } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ProviderButtons, useReplaceAccountGuard } from '@/components/feature/AuthParts';
import { Button, Screen, Text, TextField, useToast } from '@/components/ui';
import { useEnter, useSignIn, useSignInWithProvider } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { formErrors, LoginForm } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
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
  const [values, setValues] = useState({ email: '', password: '' });
  const [submitted, setSubmitted] = useState(false);
  const [notFound, setNotFound] = useState(false);

  const errors = submitted ? formErrors(LoginForm, values) : {};
  const busy = signIn.isPending || provider.isPending;
  const change = (field: keyof typeof values) => (text: string) => {
    setNotFound(false);
    setValues((now) => ({ ...now, [field]: text }));
  };

  const onSuccess = ({ isDemo, onboarded }: SignInResult) => {
    if (isDemo) showToast(t.enteredDemo);
    // The index route knows where a half-finished onboarding stopped.
    enter(onboarded ? '/home' : '/');
  };
  const submit = () => {
    setSubmitted(true);
    const form = LoginForm.safeParse(values);
    if (!form.success || busy) return;
    signIn.mutate(form.data, {
      onSuccess,
      onError: (error) =>
        isServiceError(error, 'not_found')
          ? setNotFound(true)
          : showToast(copy.common.error, 'error'),
    });
  };

  return (
    <Screen
      name="login"
      header={{ title: t.loginTitle, onBack: goBack }}
      contentStyle={styles.page}
    >
      <Text color="muted">{t.demoNote}</Text>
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
        placeholder={t.passwordPlaceholder}
        value={values.password}
        onChangeText={change('password')}
        error={errors.password}
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
        testID="login-password"
      />
      <Button
        variant="primary"
        full
        size="lg"
        label={t.login}
        loading={signIn.isPending}
        disabled={provider.isPending}
        testID="login-submit"
        onPress={submit}
      />
      <ProviderButtons
        disabled={busy}
        onPress={(id) =>
          guard(() =>
            provider.mutate(id, {
              onSuccess,
              onError: () => showToast(copy.common.error, 'error'),
            }),
          )
        }
      />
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
