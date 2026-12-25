import type { CommunityService } from '@/services/types';

import { load, run } from './client';
import { once } from './once';
import {
  ChallengeView,
  CommunityPerson,
  CommunityView,
  PostView,
  RankedCommunity,
  z,
} from './views';

const byId = (id: string) => load(CommunityView, 'get_community', { id });
const people = (community: string, wanted: 'active' | 'pending') =>
  load(z.array(CommunityPerson), 'community_people', { community, wanted });
const challengeById = (id: string) => load(ChallengeView, 'get_challenge', { id });

export const community: CommunityService = {
  list: (filter = {}) =>
    load(z.array(CommunityView), 'communities', {
      in_city: filter.city,
      with_sport: filter.sport,
      mine: filter.mine ?? false,
    }),
  byId,
  members: async (id) => (await people(id, 'active')).map((row) => row.user),
  leaderboard: (id) => people(id, 'active'),
  pending: async (id) => (await people(id, 'pending')).map((row) => row.user),
  answerMember: async (id, person, accept) => {
    await run('answer_member', { community: id, person, accept });
  },
  setModerator: async (id, person, on) => {
    await run('set_moderator', { community: id, person, on_: on });
  },
  ranking: (city) => load(z.array(RankedCommunity), 'city_ranking', { city }),
  posts: (id) => load(z.array(PostView), 'posts_by', { community: id }),
  setMember: async (id, on) => {
    await run('set_member', { community: id, on_: on });
  },
  create: (input) =>
    once(`community:${JSON.stringify(input)}`, async (id) => {
      await run('create_community', { id, input });
      return byId(id);
    }),
  update: async (id, input) => {
    await run('update_community', { id, input });
  },
  challenges: (id) => load(z.array(ChallengeView), 'challenges', { community: id }),
  challengeById,
  setChallengeJoined: async (challenge, on) => ({
    completed: await load(z.boolean(), 'set_challenge_joined', { challenge, on_: on }),
  }),
  createChallenge: (input) =>
    once(`challenge:${JSON.stringify(input)}`, async (id) => {
      await run('create_challenge', { id, input });
      return challengeById(id);
    }),
};
