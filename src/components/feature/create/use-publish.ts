import { useToast } from '@/components/ui';
import { useAppRouter } from '@/hooks/use-app-router';
import { errorText } from '@/lib/errors';

/** Saves, goes back to the start and says what happened. A failure keeps the form as it is. */
export function usePublish() {
  const router = useAppRouter();
  const { showToast } = useToast();
  return async <T>(save: () => Promise<T>, message: string | ((result: T) => string)) => {
    let result: T;
    try {
      result = await save();
    } catch (error) {
      showToast(errorText(error), 'error');
      return false;
    }
    router.dismissTo('/home');
    showToast(typeof message === 'string' ? message : message(result));
    return true;
  };
}
