import { useToast } from '@/components/ui';
import { useAnswerRequest, useConnect, useFollow, useThreadWith } from '@/hooks/queries';
import { useAppRouter } from '@/hooks/use-app-router';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import type { UserView } from '@/services';

const t = copy.people;

/** Connecting, following and writing to somebody, with the messages that go with it. */
export function usePeopleActions() {
  const { showToast } = useToast();
  const router = useAppRouter();
  const { mutateAsync: connect } = useConnect();
  const { mutateAsync: answer } = useAnswerRequest();
  const { mutateAsync: follow } = useFollow();
  const { mutateAsync: threadWith } = useThreadWith();
  const failed = (error: unknown) => showToast(errorText(error), 'error');
  return {
    toggleConnect: ({ id, connection }: UserView) => {
      const on = connection !== 'sent';
      if (on) haptic.success();
      connect({ id, on }).then(() => showToast(on ? t.sentToast : t.cancelled), failed);
    },
    accept: (userId: string) => {
      haptic.success();
      answer({ userId, accept: true }).then(() => showToast(t.accepted), failed);
    },
    toggleFollow: ({ id, isFollowing }: UserView) => {
      follow({ id, on: !isFollowing }).catch(failed);
    },
    message: (userId: string) => {
      threadWith(userId).then((id) => router.push(`/messages/${id}`), failed);
    },
  };
}
