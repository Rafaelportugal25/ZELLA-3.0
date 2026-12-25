import { Ellipsis } from 'lucide-react-native';

import { IconButton } from '@/components/ui';
import { copy } from '@/lib/copy';

import { useSafetyMenu, type SafetyMenuProps } from './use-safety';

/** The "…" of a header, with "Denunciar", "Bloquear" and what else the person may do. */
export function SafetyButton({
  onPhoto = false,
  onOpenChange,
  ...menu
}: SafetyMenuProps & { onPhoto?: boolean; onOpenChange?: (open: boolean) => void }) {
  const openMenu = useSafetyMenu();
  return (
    <IconButton
      variant={onPhoto ? 'onPhoto' : undefined}
      icon={Ellipsis}
      label={copy.post.menu.title}
      testID="safety-menu"
      onPress={() => {
        onOpenChange?.(true);
        openMenu(menu, () => onOpenChange?.(false));
      }}
    />
  );
}
