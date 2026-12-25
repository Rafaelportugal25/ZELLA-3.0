import { useToast } from '@/components/ui';
import { useSetMember } from '@/hooks/queries';
import { useOnce } from '@/hooks/use-once';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import type { CommunityView } from '@/services';

import { useConfirm } from '../create/use-leave-guard';

const t = copy.communities;

/** Joins, asks to join or leaves, with the message that goes with it. Leaving asks first. */
export function useMembership() {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const { mutateAsync: setMember } = useSetMember();
  const save = (id: string, on: boolean, message: string) =>
    setMember({ id, on }).then(
      () => showToast(message),
      (error: unknown) => showToast(errorText(error), 'error'),
    );
  const once = useOnce(700);
  const toggle = ({ id, name, role, isPrivate, isPending }: CommunityView) => {
    if (role) {
      confirm({
        title: t.leaveTitle(name),
        text: t.leaveText,
        action: t.leave,
        cancel: t.stay,
        onConfirm: () => void save(id, false, t.left),
      });
    } else if (isPending) {
      void save(id, false, t.cancelled);
    } else {
      haptic.success();
      void save(id, true, isPrivate ? t.asked : t.welcome(name));
    }
  };
  return (community: CommunityView) => once(() => toggle(community));
}
