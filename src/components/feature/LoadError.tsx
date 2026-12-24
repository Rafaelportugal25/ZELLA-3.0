import { EmptyState } from '@/components/ui';
import { copy } from '@/lib/copy';

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      title={copy.common.errorTitle}
      text={copy.common.error}
      cta={{ label: copy.common.retry, onPress: onRetry }}
    />
  );
}
