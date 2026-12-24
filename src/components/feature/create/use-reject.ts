import { useToast } from '@/components/ui';
import { copy } from '@/lib/copy';

/** Answer to a form sent with errors, which may be above the part in sight. */
export function useReject() {
  const { showToast } = useToast();
  return () => {
    showToast(copy.editor.review, 'error');
  };
}
