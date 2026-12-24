import { useRouter } from 'expo-router';

import { EmptyState, Screen } from '@/components/ui';
import { copy } from '@/lib/copy';

export default function NotFound() {
  const router = useRouter();
  return (
    <Screen name="not-found" contentStyle={{ justifyContent: 'center' }}>
      <EmptyState
        title={copy.notFound.title}
        text={copy.notFound.text}
        cta={{ label: copy.common.goHome, onPress: () => router.replace('/home') }}
      />
    </Screen>
  );
}
