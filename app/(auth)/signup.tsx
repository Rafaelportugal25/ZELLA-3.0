import { useRouter } from 'expo-router';
import { Lock, Mail, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LegalText, ProviderButtons, useReplaceAccountGuard } from '@/components/feature/AuthParts';
import { Button, Checkbox, Screen, TextField, Text, useSheet, useToast } from '@/components/ui';
import { useEnter, useSignInWithProvider, useSignUp } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { formErrors, SignupForm } from '@/lib/auth-forms';
import { copy } from '@/lib/copy';
import { space } from '@/theme';

const t = copy.auth;

export default function SignupScreen() {
  const router = useRouter();
  const goBack = useGoBack('/welcome');
  const enter = useEnter();
  const guard = useReplaceAccountGuard();
  const { openSheet } = useSheet();
  const { showToast } = useToast();
  const signUp = useSignUp();
  const provider = useSignInWithProvider();
  const [values, setValues] = useState({ name: '', email: '', password: '', terms: false });
  const [submitted, setSubmitted] = useState(false);

  const errors = submitted ? formErrors(SignupForm, values) : {};
  const busy = signUp.isPending || provider.isPending;
  const change =
    <K extends keyof typeof values>(field: K) =>
    (value: (typeof values)[K]) =>
      setValues((now) => ({ ...now, [field]: value }));
  const onError = () => showToast(copy.common.error, 'error');

  const submit = () => {
    setSubmitted(true);
    const form = SignupForm.safeParse(values);
    if (!form.success || busy) return;
    const { name, email, password } = form.data;
    guard(() =>
      signUp.mutate(
        { name, email, password },
        { onSuccess: () => enter('/onboarding/1'), onError },
      ),
    );
  };

  return (
    <Screen
      name="signup"
      header={{ title: t.signupTitle, onBack: goBack }}
      contentStyle={styles.page}
    >
      <Text color="muted">{t.demoNote}</Text>
      <TextField
        floating
        label={t.name}
        icon={UserRound}
        placeholder={t.namePlaceholder}
        value={values.name}
        onChangeText={change('name')}
        error={errors.name}
        autoComplete="name"
        autoCapitalize="words"
        maxLength={60}
        testID="signup-name"
      />
      <TextField
        floating
        label={t.email}
        icon={Mail}
        placeholder={t.emailPlaceholder}
        value={values.email}
        onChangeText={change('email')}
        error={errors.email}
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        testID="signup-email"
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
        autoComplete="new-password"
        testID="signup-password"
      />
      <View>
        <Checkbox
          label={t.accept}
          checked={values.terms}
          onChange={change('terms')}
          error={errors.terms}
          testID="signup-terms"
        />
        <View style={styles.legal}>
          <Button
            size="sm"
            variant="ghost"
            label={t.readTerms}
            testID="read-terms"
            onPress={() => openSheet(<LegalText kind="terms" />, { title: t.terms.title })}
          />
          <Button
            size="sm"
            variant="ghost"
            label={t.readPrivacy}
            testID="read-privacy"
            onPress={() => openSheet(<LegalText kind="privacy" />, { title: t.privacy.title })}
          />
        </View>
      </View>
      <Button
        variant="primary"
        full
        size="lg"
        label={t.signup}
        loading={signUp.isPending}
        disabled={provider.isPending}
        testID="signup-submit"
        onPress={submit}
      />
      <ProviderButtons
        disabled={busy}
        onPress={(id) =>
          guard(() =>
            provider.mutate(id, {
              onSuccess: () => {
                showToast(t.enteredDemo);
                enter('/home');
              },
              onError,
            }),
          )
        }
      />
      <Button
        variant="ghost"
        label={t.hasAccount}
        style={styles.center}
        onPress={() => router.replace('/login')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: space.xl, paddingBottom: space.xxxl },
  legal: { flexDirection: 'row', marginLeft: space.xl },
  center: { alignSelf: 'center' },
});
