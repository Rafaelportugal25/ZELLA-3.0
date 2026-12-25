import type { RealtimeChannel } from '@supabase/supabase-js';

import type { ChatEvent, MessageService } from '@/services/types';

import { ServiceError } from '../errors';
import { load, myId, run, supabase } from './client';
import { once } from './once';
import { MessageView, pageOf, ThreadInfo, ThreadView, z } from './views';

const RETRY_MS = 15_000;
const TYPING_EVERY_MS = 2500;
/** One private channel for each person. The database writes to it; only its owner may listen. */
const channelOf = (userId: string) => `user:${userId}`;

let lastTyping = 0;

export const message: MessageService = {
  threads: () => load(z.array(ThreadView), 'threads'),
  thread: (id) => load(ThreadInfo, 'get_thread', { id }),
  messages: (thread, cursor) => load(pageOf(MessageView), 'messages', { thread, before: cursor }),
  send: (thread, text, attachment) =>
    once(`message:${thread}:${text}:${attachment?.id}`, async (id) => {
      await run('send_message', { id, thread, body: text, attachment });
    }),
  remove: async (id) => {
    await run('delete_message', { id });
  },
  answerRequest: async (thread, accept) => {
    await run('answer_message_request', { thread, accept });
  },
  react: async (id, reaction) => {
    await run('react_to_message', { message: id, reaction });
  },
  markRead: async (thread) => {
    await run('mark_thread_read', { thread });
  },
  threadWith: (person) => load(z.string(), 'thread_with', { person }),
  typing: (threadId) => {
    const now = Date.now();
    if (now - lastTyping < TYPING_EVERY_MS) return;
    lastTyping = now;
    void run('tell_typing', { thread: threadId }).catch(() => undefined);
  },
  listen: (onEvent) => {
    let channel: RealtimeChannel | undefined;
    let stopped = false;
    let wasOn = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const start = async () => {
      const id = await myId();
      await supabase().realtime.setAuth();
      if (stopped) return;
      channel = supabase()
        .channel(channelOf(id), { config: { private: true } })
        .on('broadcast', { event: '*' }, ({ event, payload }) => {
          const { threadId, userId } = payload as { threadId?: string; userId?: string };
          const what: ChatEvent =
            event === 'typing' && threadId && userId
              ? { type: 'typing', threadId, userId }
              : event === 'message' && threadId
                ? { type: 'message', threadId }
                : { type: 'news' };
          onEvent(what);
        })
        .subscribe((status) => {
          if (status !== 'SUBSCRIBED') return;
          // What arrived while the connection was down did not come through here.
          if (wasOn) onEvent({ type: 'back' });
          wasOn = true;
        });
    };
    // Opened without network: tries until there is one.
    const keepTrying = () =>
      void start().catch((error: unknown) => {
        if (stopped || (error instanceof ServiceError && error.code === 'signed_out')) return;
        retry = setTimeout(keepTrying, RETRY_MS);
      });
    keepTrying();
    return () => {
      stopped = true;
      clearTimeout(retry);
      if (channel) void supabase().removeChannel(channel);
    };
  },
};
