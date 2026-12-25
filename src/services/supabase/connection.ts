import type { ConnectionService } from '@/services/types';

import { load, run } from './client';
import { pageOf, PersonView, z } from './views';

export const network = (wanted: 'connected' | 'received' | 'sent' | 'muted' | 'blocked') =>
  load(z.array(PersonView), 'my_network', { wanted });

export const connection: ConnectionService = {
  suggestions: (filter = {}, cursor) =>
    load(pageOf(PersonView), 'suggestions', {
      in_city: filter.city,
      with_sport: filter.sport,
      at_level: filter.level,
      after: cursor,
    }),
  requests: () => network('received'),
  network: () => network('connected'),
  request: async (person) => {
    await run('request_connection', { person });
  },
  remove: async (person) => {
    await run('remove_connection', { person });
  },
  answer: async (person, accept) => {
    await run('answer_connection', { person, accept });
  },
  setFollowing: async (person, follow) => {
    await run('set_following', { person, follow });
  },
};
