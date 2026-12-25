import { useRef, useState } from 'react';
import type { HostInstance } from 'react-native';

import { useToast } from '@/components/ui';
import { copy } from '@/lib/copy';
import { haptic } from '@/lib/haptics';
import { savePicture, sharePicture } from '@/lib/picture';

/** Turns the view with `ref` into a PNG, to share or to keep. */
export function usePicture(name: string) {
  const ref = useRef<HostInstance>(null);
  const [busy, setBusy] = useState(false);
  const { showToast } = useToast();
  const make = async (how: typeof savePicture) => {
    setBusy(true);
    try {
      const result = await how(ref, name);
      if (result === 'saved') haptic.success();
      if (result !== 'shared')
        showToast(copy.picture[result], result === 'denied' ? 'error' : 'success');
    } catch {
      showToast(copy.picture.failed, 'error');
    }
    setBusy(false);
  };
  return {
    ref,
    busy,
    share: () => void make(sharePicture),
    save: () => void make(savePicture),
  };
}
