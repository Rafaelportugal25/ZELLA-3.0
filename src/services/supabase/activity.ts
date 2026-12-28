import type { ActivityService } from '@/services/types';
import type { NewActivity } from '@/types/models';

import { load, run } from './client';
import { once } from './once';
import { Activity, ActivityView, z } from './views';

const Published = z.object({
  activity_id: z.string(),
  communities: z.number(),
  completed: z.array(z.string()),
  xp: z.number(),
});

/** Mine, newest first. `since` keeps the answer small when only the last weeks matter. */
export const myActivities = (since?: Date) =>
  load(z.array(Activity), 'activities', { since: since?.toISOString(), max_rows: 1000 });

const byId = (id: string) => load(ActivityView, 'get_activity', { id });

/** The hour of a workout typed by hand follows the clock, so another try does not have the same. */
const keyOf = (input: NewActivity) =>
  JSON.stringify(
    input.source === 'manual' && !input.isExact
      ? { ...input, startedAt: new Date(input.startedAt).toDateString() }
      : input,
  );

export const activity: ActivityService = {
  byUser: (person) =>
    load(z.array(Activity), 'activities', { person: person === 'me' ? null : person }),
  byId,
  create: (input, route) =>
    once(`activity:${keyOf(input)}`, async (id) => {
      const done = Published.parse(await run('publish_activity', { id, input }));
      // The workout is safe already: a route that fails does not undo it.
      if (route && route.length > 1) {
        await run('save_route', { activity: id, points: route }).catch(() => undefined);
      }
      const saved = await byId(id);
      return {
        activity: saved,
        post: saved.post ?? null,
        communities: done.communities,
        completed: done.completed,
        xp: done.xp,
      };
    }),
  remove: async (id) => {
    await run('delete_activity', { id });
  },
  setRouteShared: async (id, on) => {
    await run('set_route_shared', { activity: id, on_: on });
  },
  hidePlace: async (place) => {
    await run('hide_here', place);
  },
};
