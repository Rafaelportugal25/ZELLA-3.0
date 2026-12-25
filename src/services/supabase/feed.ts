import type { FeedService } from '@/services/types';

import { network } from './connection';
import { ask, load, myId, run, supabase } from './client';
import { once } from './once';
import { CommentView, pageOf, PostView, StoryView, z } from './views';

/** Lists of things that a person keeps: a row for each one. */
async function mark(table: 'saved_posts' | 'hidden_posts', postId: string, on: boolean) {
  const user_id = await myId();
  const rows = supabase().from(table);
  await ask(
    on
      ? rows.upsert({ user_id, post_id: postId }, { ignoreDuplicates: true }).select('post_id')
      : rows.delete().eq('user_id', user_id).eq('post_id', postId).select('post_id'),
  );
}

const post = (id: string) => load(PostView, 'get_post', { id });

export const feed: FeedService = {
  list: (tab, cursor) => load(pageOf(PostView), 'feed', { tab, after: cursor }),
  byId: post,
  byAuthor: (person) =>
    load(z.array(PostView), 'posts_by', { person: person === 'me' ? null : person }),
  saved: () => load(z.array(PostView), 'posts_by', { saved: true }),
  setKudos: async (id, on, reaction) => {
    await run('set_kudos', { post: id, give: on, reaction });
  },
  setSaved: (id, on) => mark('saved_posts', id, on),
  hide: (id) => mark('hidden_posts', id, true),
  mute: async (muted_id, on) => {
    const user_id = await myId();
    const rows = supabase().from('mutes');
    await ask(
      on
        ? rows.upsert({ user_id, muted_id }, { ignoreDuplicates: true }).select('muted_id')
        : rows.delete().eq('user_id', user_id).eq('muted_id', muted_id).select('muted_id'),
    );
  },
  muted: () => network('muted'),
  publish: (input) =>
    once(`post:${JSON.stringify(input)}`, async (id) => {
      await run('publish_post', { id, input });
      return post(id);
    }),
  edit: async (id, text) => {
    await run('edit_post', { id, body: text });
  },
  remove: async (id) => {
    await run('delete_post', { id });
  },
  comments: (id, cursor) => load(pageOf(CommentView), 'comments', { post: id, after: cursor }),
  addComment: (postId, text, replyToId) =>
    once(`comment:${postId}:${replyToId}:${text}`, async (id) => {
      await run('add_comment', { id, post: postId, body: text, reply_to: replyToId });
    }),
  removeComment: async (id) => {
    await run('delete_comment', { id });
  },
  setCommentLike: async (comment, on) => {
    await run('set_comment_like', { comment, on_: on });
  },
  stories: () => load(z.array(StoryView), 'stories'),
  addStory: (input) =>
    once(`story:${JSON.stringify(input)}`, async (id) => {
      await run('add_story', { id, input });
    }),
  removeStory: async (id) => {
    await run('remove_story', { id });
  },
  markStorySeen: async (person) => {
    await run('mark_story_seen', { person });
  },
};
