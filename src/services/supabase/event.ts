import type { EventService } from '@/services/types';

import { ServiceError } from '../errors';
import { ask, load, myId, run, supabase } from './client';
import { once } from './once';
import { CheckIn, CheckInCode, EventView, pageOf, User, z } from './views';

const AGENDA = 100;
const byId = (id: string) => load(EventView, 'get_event', { id });

export const event: EventService = {
  list: (filter = {}, cursor) =>
    load(pageOf(EventView), 'events', {
      of_community: filter.communityId,
      in_city: filter.city,
      with_sport: filter.sport,
      free_only: filter.freeOnly ?? false,
      connections_only: filter.connectionsOnly ?? false,
      after: cursor,
    }),
  byId,
  agenda: async () =>
    (await load(pageOf(EventView), 'events', { agenda: true, max_rows: AGENDA })).items,
  setGoing: async (id, on) => {
    await run('set_going', { event: id, on_: on });
  },
  setSaved: async (event_id, on) => {
    const user_id = await myId();
    const rows = supabase().from('saved_events');
    await ask(
      on
        ? rows.upsert({ user_id, event_id }, { ignoreDuplicates: true }).select('event_id')
        : rows.delete().eq('user_id', user_id).eq('event_id', event_id).select('event_id'),
    );
  },
  people: (id) => load(z.array(User), 'event_people', { event: id }),
  register: async (id, lotId) => {
    await run('register_free', { event: id, lot: lotId });
    return { status: 'confirmed' };
  },
  checkIn: async (id, proof = {}) => {
    const { error, communities } = await load(CheckIn, 'check_in', {
      event: id,
      code: proof.code,
      lat: proof.lat,
      lng: proof.lng,
      accuracy_m: proof.accuracyM,
    });
    return error ? { status: error } : { status: 'done', communities: communities ?? 0 };
  },
  checkInCode: (id) => load(CheckInCode, 'checkin_code', { event: id }),
  cancel: async (id) => {
    await run('cancel_event', { event: id });
  },
  shareCheckIn: async (id) => {
    await run('share_checkin', { event: id });
  },
  create: (input) =>
    once(`event:${JSON.stringify(input)}`, async (id) => {
      // Selling comes with the payments.
      if (input.price > 0) throw new ServiceError('payments_off');
      await run('create_event', { id, input });
      return byId(id);
    }),
};
