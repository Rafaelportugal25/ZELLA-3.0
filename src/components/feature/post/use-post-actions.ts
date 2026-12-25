import { useToast } from '@/components/ui';
import { useKudos, useSavePost } from '@/hooks/queries';
import { copy } from '@/lib/copy';
import { errorText } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import type { PostView } from '@/services';
import type { Message, Reaction } from '@/types/models';

import { useShareSheet } from '../messages/ShareSheet';

const t = copy.post;

/** What a post is about, in one line. Used to share it. */
export function postHeadline(post: PostView): string {
  switch (post.type) {
    case 'workout':
      return post.activity?.title ?? t.title;
    case 'checkin':
      return post.event?.name ?? t.title;
    case 'news':
      return post.news?.title ?? t.title;
    case 'photo':
      return post.text ?? t.title;
    default:
      return post.title;
  }
}

/** Workouts and check-ins go to a conversation as what they show, not as a post. */
function attachmentOf(post: PostView): NonNullable<Message['attachment']> {
  if (post.type === 'workout') return { kind: 'activity', id: post.activityId };
  if (post.type === 'checkin') return { kind: 'event', id: post.eventId };
  return { kind: 'post', id: post.id };
}

export function usePostActions(post: PostView) {
  const { showToast } = useToast();
  const openShare = useShareSheet();
  const { mutateAsync: setKudos } = useKudos();
  const { mutateAsync: setSaved } = useSavePost();
  const onError = (error: unknown) => showToast(errorText(error), 'error');

  // Promises, not `mutate` callbacks: those are lost when the card leaves the screen.
  return {
    giveKudos: (reaction?: Reaction) => {
      haptic.success();
      setKudos({ id: post.id, on: true, reaction }).catch(onError);
    },
    removeKudos: () => {
      setKudos({ id: post.id, on: false }).catch(onError);
    },
    toggleSaved: () => {
      const on = !post.isSaved;
      setSaved({ id: post.id, on }).then(() => on && showToast(t.saved), onError);
    },
    sharePost: () =>
      openShare({
        attachment: attachmentOf(post),
        text: t.shareText(postHeadline(post), post.author.name),
        path: `/post/${post.id}`,
      }),
  };
}
