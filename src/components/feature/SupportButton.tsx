import { Linking } from 'react-native';

import { Button, useToast } from '@/components/ui';
import { SUPPORT_EMAIL } from '@/config/backend';
import { copy } from '@/lib/copy';

const t = copy.legal;

/** Only once there is an address that somebody reads (BLOQUEIOS.md). */
export function SupportButton() {
  const { showToast } = useToast();
  if (!SUPPORT_EMAIL) return null;
  return (
    <Button
      variant="secondary"
      label={t.support}
      testID="support"
      onPress={() =>
        void Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() =>
          showToast(t.supportAt(SUPPORT_EMAIL)),
        )
      }
    />
  );
}
