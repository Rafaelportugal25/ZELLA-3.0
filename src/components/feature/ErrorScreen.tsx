import { useRouter, useSegments, type ErrorBoundaryProps } from 'expo-router';
import { useEffect } from 'react';

import { Button, Screen } from '@/components/ui';
import { copy } from '@/lib/copy';
import { reportError } from '@/lib/report-error';

import { LoadError } from './LoadError';

/** A screen that broke: try again, or leave it. */
export function ErrorScreen({ error, retry }: ErrorBoundaryProps) {
  const router = useRouter();
  const segments = useSegments();
  useEffect(() => reportError(error, segments), [error, segments]);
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
