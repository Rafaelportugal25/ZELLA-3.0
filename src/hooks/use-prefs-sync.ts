import { useEffect } from 'react';

import { services } from '@/services';
import { usePrefs } from '@/store/prefs';

import { useIsReal } from './use-auth';

/** Theme, units and notices follow the account to another phone. The demo keeps them here. */
export function usePrefsSync() {
  const isReal = useIsReal();
  useEffect(() => {
    if (!isReal) return;
    let stop: (() => void) | undefined;
    let isOver = false;
    services.user
      .prefs()
      .then((saved) => {
        if (isOver) return;
        usePrefs.setState(saved);
        stop = usePrefs.subscribe((prefs) => {
          // Not worth a message: it stays right on this phone, and goes along with the next change.
          services.user.setPrefs(prefs).catch(() => undefined);
        });
      })
      .catch(() => undefined);
    return () => {
      isOver = true;
      stop?.();
    };
  }, [isReal]);
}
