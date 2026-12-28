import { Redirect } from 'expo-router';
import { StyleSheet } from 'react-native';

import { LoadError } from '@/components/feature/LoadError';
import { Factor, FactorOn } from '@/components/feature/settings/Factor';
import { Screen, Skeleton, useToast } from '@/components/ui';
import { useFactor, useIsReal } from '@/hooks/use-auth';
import { useGoBack } from '@/hooks/use-go-back';
import { copy } from '@/lib/copy';
import { space } from '@/theme';

const t = copy.auth.factor;

export default function FactorScreen() {
  const goBack = useGoBack('/settings');
  const { showToast } = useToast();
  const isReal = useIsReal();
  const { data, isError, refetch } = useFactor(isReal);
  // The demo has nothing to protect.
  if (!isReal) return <Redirect href="/settings" />;
  const done = (text: string) => () => {
    showToast(text);
    goBack();
  };
  return (
    <Screen name="factor" header={{ title: t.title, onBack: goBack }} contentStyle={styles.page}>
      {isError ? (
        <LoadError onRetry={() => refetch()} />
      ) : !data ? (
        <Skeleton height={200} />
      ) : data === 'ready' ? (
        <FactorOn onDone={done(t.dropped)} />
      ) : (
        <Factor isNew={data === 'setup'} onDone={done(t.enabled)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { gap: space.xl, paddingBottom: space.xxxl } });
