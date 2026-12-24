import { useRouter, type ErrorBoundaryProps } from 'expo-router';

import { Button, Screen } from '@/components/ui';
import { copy } from '@/lib/copy';

import { LoadError } from './LoadError';

/** A screen that broke: try again, or leave it. */
export function ErrorScreen({ retry }: ErrorBoundaryProps) {
  const router = useRouter();
  return (
    <Screen name="error" contentStyle={{ justifyContent: 'center' }}>
      <LoadError onRetry={() => void retry()} />
      <Button
        variant="ghost"
        label={copy.common.goHome}
        testID="error-home"
        style={{ alignSelf: 'center' }}
        onPress={() => {
          router.replace('/home');
          void retry();
        }}
      />
    </Screen>
  );
}
