import { useEffect } from 'react';

import { services } from '@/services';
import { useSession } from '@/store/session';
import { usePrefs } from '@/store/prefs';

import { useIsReal } from './use-auth';

/** Theme, units and notices follow the account to another phone. The demo keeps them here. */
export function usePrefsSync() {
  const isReal = useIsReal();
  const userId = useSession((s) => s.userId);
  useEffect(() => {
    if (!isReal) return;
    let stop: (() => void) | undefined;
    let isOver = false;
    // Not worth a message: it stays right on this phone, and goes along with the next change.
    const send = (prefs: ReturnType<typeof usePrefs.getState>) =>
      void services.user.setPrefs(prefs).catch(() => undefined);
    services.user
      .prefs()
      .then((saved) => {
        if (isOver) return;
        usePrefs.setState(saved);
        stop = usePrefs.subscribe(send);
      })
      .catch(() => {
        // Without network, what changes here still goes to the server later.
        if (!isOver) stop = usePrefs.subscribe(send);
      });
    return () => {
      isOver = true;
      stop?.();
    };
  }, [isReal, userId]);
}
