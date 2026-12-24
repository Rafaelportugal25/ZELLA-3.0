import { copy } from '@/lib/copy';
import type { ThreadView } from '@/services';
import type { User } from '@/types/models';

const t = copy.messages;

/** Last message in one line, with who wrote it when that is not obvious. */
export function previewOf({ lastMessage, members, communityId }: ThreadView, me: User): string {
  const { text, attachment, authorId } = lastMessage;
  const line = text || (attachment ? t.sharedText[attachment.kind] : '');
  if (authorId === me.id) return t.from(t.you, line);
  const author = members.find(({ id }) => id === authorId);
  return communityId && author ? t.from(author.name.split(' ')[0], line) : line;
}
