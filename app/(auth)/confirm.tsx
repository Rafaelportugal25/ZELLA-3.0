import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { useCaptcha } from '@/components/feature/Captcha';
import { Button, Screen, Text, useToast } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { useResendConfirmation } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { space } from '@/theme';

const t = copy.auth.confirm;
/** The server accepts one e-mail a minute. */
const WAIT = 60;

export default function ConfirmScreen() {
  const router = useAppRouter();
  const goBack = useGoBack('/login');
  const { email = '', from } = useLocalSearchParams<{ email: string; from?: string }>();
  // Trying to log in sends nothing.
  const wasSent = from !== 'login';
  const { showToast } = useToast();
  const { mutate: resend, isPending } = useResendConfirmation();
  const captcha = useCaptcha();
  const [wait, setWait] = useState(wasSent ? WAIT : 0);

  const isWaiting = wait > 0;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setInterval(() => setWait((now) => now - 1), 1000);
    return () => clearInterval(timer);
  }, [isWaiting]);

  return (
    <Screen name="confirm" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      <Text>{wasSent ? t.text(email) : t.waiting(email)}</Text>
      <Text color="muted">{t.spam}</Text>
      {captcha.widget}
      <Button
        full
        variant="primary"
        size="lg"
        label={t.login}
        testID="confirm-login"
        onPress={() => router.replace('/login')}
      />
      <Button
        full
        label={isWaiting ? t.wait(wait) : t.resend}
        loading={isPending}
        disabled={isWaiting || !captcha.ready || email === ''}
        testID="confirm-resend"
        onPress={() =>
          resend(
            { email, captcha: captcha.token },
            {
              onSuccess: () => {
                setWait(WAIT);
                showToast(t.sent);
              },
              onError: (error) => showToast(errorText(error), 'error'),
              onSettled: captcha.renew,
            },
          )
        }
      />
      <Button
        variant="ghost"
        label={t.change}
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
