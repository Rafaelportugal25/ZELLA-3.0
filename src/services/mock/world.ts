import { isSameDay } from 'date-fns';

import { getSeed } from '@/data';
import { DEMO_IDS } from '@/config/routes';
import { earnedMedals } from '@/lib/profile';
import { isRecent, pointsFor, rankCommunities, tierFor } from '@/lib/scoring';
import { usePlanStore } from '@/store/plan';
import { useSession } from '@/store/session';
import { useSocial, type ConnectionStatus } from '@/store/social';
import type { CommunityView, EventView, PostView, UserView } from '@/services/types';
import type { Activity, Community, Post, SportEvent, User } from '@/types/models';

import { found, ServiceError } from './network';

/** Seeds plus everything the user did: the single place where the two are merged. */
export function world() {
  const seed = getSeed();
  const session = useSession.getState();
  const social = useSocial.getState();
  if (!session.userId) throw new ServiceError('signed_out');

  const isDemo = session.userId === DEMO_IDS.gabriel;
  const base = found(session.account ?? seed.users.find((u) => u.id === session.userId));

  const connection = (id: string): ConnectionStatus => {
    const changed = social.connections[id];
    if (changed) return changed;
    if (base.connectionIds.includes(id)) return 'connected';
    return isDemo && seed.pendingRequestIds.includes(id) ? 'received' : 'none';
  };
  const isFollowing = (id: string) => social.following[id] ?? base.followingIds.includes(id);

  const others = seed.users
    .filter((u) => u.id !== base.id)
    .map((u) => {
      const mine = social.recommendations[u.id];
      return mine ? { ...u, recommendations: [mine, ...u.recommendations] } : u;
    });
  const connectionIds = others.filter((u) => connection(u.id) === 'connected').map((u) => u.id);
  const newHours = social.activities.reduce((sum, a) => sum + a.durationSec / 3600, 0);
  const newSteps = social.activities.reduce((sum, a) => sum + (a.steps ?? 0), 0);
  const newKm = social.activities.reduce((sum, a) => sum + (a.distanceKm ?? 0), 0);
  const me: User = {
    ...base,
    ...session.profile,
    isPro: usePlanStore.getState().isPro,
    xp: base.xp + social.xp.reduce((sum, entry) => sum + entry.amount, 0),
    connectionIds,
    connectionsCount: base.connectionsCount + connectionIds.length - base.connectionIds.length,
    followingIds: others.filter((u) => isFollowing(u.id)).map((u) => u.id),
    stats: {
      ...base.stats,
      workouts: base.stats.workouts + social.activities.length,
      hours: Math.round((base.stats.hours + newHours) * 10) / 10,
      steps: base.stats.steps + newSteps,
      km: Math.round(base.stats.km + newKm),
    },
  };
  const users = [me, ...others];
  const user = (id: string) => found(users.find((u) => u.id === (id === 'me' ? me.id : id)));

  const activities = [...social.activities, ...seed.activities].sort((a, b) =>
    b.startedAt.localeCompare(a.startedAt),
  );
  const checkedInAt = (event: SportEvent) => {
    // Seeded events move with the date, so an old check-in does not count for a new edition.
    const when = social.checkins[event.id];
    return when && isSameDay(new Date(when), new Date(event.startsAt)) ? when : null;
  };

  const toggled = (ids: string[], on: boolean | undefined) => {
    const was = ids.includes(me.id);
    const now = on ?? was;
    const list = now === was ? ids : now ? [...ids, me.id] : ids.filter((id) => id !== me.id);
    return { list, delta: Number(now) - Number(was) };
  };
  const communities: Community[] = [...social.communities, ...seed.communities].map((c) => {
    const { list, delta } = toggled(c.memberIds, social.memberships[c.id]);
    return {
      ...c,
      ...social.communityEdits[c.id],
      memberIds: list,
      memberCount: c.memberCount + delta,
    };
  });
  const community = (id: string) => found(communities.find((c) => c.id === id));

  /** Points the user added since the demo began. They count for every community they belong to. */
  const myPoints = pointsFor({
    hours: social.activities
      .filter((a) => isRecent(a.startedAt))
      .reduce((sum, a) => sum + a.durationSec / 3600, 0),
    checkins: Object.values(social.checkins).filter((date) => isRecent(date)).length,
  });
  const ranking = (city: Community['city']) =>
    rankCommunities(
      communities.filter((c) => c.city === city),
      (id) => (community(id).memberIds.includes(me.id) ? myPoints : 0),
    );

  const events: SportEvent[] = [...social.events, ...seed.events]
    .map((e) => {
      const { list, delta } = toggled(e.goingIds, social.going[e.id]);
      return { ...e, goingIds: list, goingCount: e.goingCount + delta };
    })
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  // Set here because the medals depend on the workouts and communities above.
  me.medalIds = earnedMedals(me, activities, communities);
  const event = (id: string) => found(events.find((e) => e.id === id));

  const comments = [...seed.comments, ...social.comments];
  const canSee = (author: string, a: Activity | undefined) =>
    author === me.id ||
    !a ||
    a.visibility === 'public' ||
    (a.visibility === 'connections' && connectionIds.includes(author));
  const posts = [...social.posts, ...seed.posts]
    .filter((p) => !social.hiddenPosts[p.id])
    .filter(
      (p) =>
        p.type !== 'workout' ||
        canSee(
          p.authorId,
          activities.find((a) => a.id === p.activityId),
        ),
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const viewUser = (u: User): UserView => ({
    ...u,
    isMe: u.id === me.id,
    connection: connection(u.id),
    isFollowing: isFollowing(u.id),
    mutualCount:
      u.id === me.id ? 0 : u.connectionIds.filter((id) => connectionIds.includes(id)).length,
    tier: tierFor(u.xp),
  });
  const viewPost = (p: Post): PostView => {
    const hasKudos = Boolean(social.kudos[p.id]);
    return {
      ...p,
      author: user(p.authorId),
      isMine: p.authorId === me.id,
      hasKudos,
      reaction: hasKudos ? social.reactions[p.id] : undefined,
      kudosCount: p.kudosCount + Number(hasKudos),
      isSaved: Boolean(social.savedPosts[p.id]),
      commentCount: comments.filter((c) => c.postId === p.id).length,
      activity: p.type === 'workout' ? activities.find((a) => a.id === p.activityId) : undefined,
      event: p.type === 'checkin' ? event(p.eventId) : undefined,
      news: p.type === 'news' ? seed.news.find((n) => n.id === p.newsId) : undefined,
      community:
        p.type === 'community'
          ? community(p.communityId)
          : p.type === 'checkin'
            ? community(event(p.eventId).communityId)
            : undefined,
      companions: p.type === 'checkin' ? p.withIds.map(user) : undefined,
    };
  };
  const viewEvent = (e: SportEvent): EventView => ({
    ...e,
    isGoing: e.goingIds.includes(me.id),
    isSaved: Boolean(social.savedEvents[e.id]),
    registeredLotId: social.registrations[e.id] ?? null,
    checkedInAt: checkedInAt(e),
    isCheckInShared: social.posts.some(
      (p) =>
        p.type === 'checkin' &&
        p.eventId === e.id &&
        isSameDay(new Date(p.createdAt), new Date(e.startsAt)),
    ),
    connectionsGoing: e.goingIds.filter((id) => connectionIds.includes(id)).map(user),
    organizer: community(e.communityId),
    canManage: community(e.communityId).founderId === me.id,
  });
  const viewCommunity = (c: Community): CommunityView => {
    const { position, change, points, pointsPerMember } = found(
      ranking(c.city).find((r) => r.community.id === c.id),
    );
    const isMember = c.memberIds.includes(me.id);
    return {
      ...c,
      role:
        c.founderId === me.id
          ? 'founder'
          : !isMember
            ? null
            : c.moderatorIds.includes(me.id)
              ? 'moderator'
              : 'member',
      isPending: !isMember && c.isPrivate && Boolean(social.joinRequests[c.id]),
      position,
      change,
      points,
      pointsPerMember,
      people: c.memberIds.map(user),
      pendingCount: 0,
    };
  };
  const challenges = [...social.newChallenges, ...seed.challenges];

  return {
    seed,
    social,
    isDemo,
    me,
    others,
    user,
    activities,
    communities,
    community,
    ranking,
    challenges,
    events,
    event,
    comments,
    posts,
    viewUser,
    viewPost,
    viewEvent,
    viewCommunity,
  };
}

export type World = ReturnType<typeof world>;
