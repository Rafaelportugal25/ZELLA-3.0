import { differenceInCalendarDays, differenceInHours, isSameDay, subMinutes } from 'date-fns';

import { buildWatchWorkouts } from '@/data/activities';
import { memberPoints } from '@/data/communities';
import { buildHealth } from '@/data/health';
import { getSeed } from '@/data';
import { TRENDS } from '@/data/news';
import { PRO_PRICING, type PaywallTrigger } from '@/config/pro';
import { sports } from '@/data/sports';
import { createRandom, hash } from '@/lib/random';
import { copy } from '@/lib/copy';
import { isRecent, POINTS_PER_CHECKIN, pointsFor, streakDays, XP } from '@/lib/scoring';
import { plain } from '@/lib/text';
import { replyTo } from '@/lib/replies';
import type {
  ChallengeView,
  DueTrigger,
  ChatEvent,
  MessageView,
  Services,
  ThreadInfo,
  ThreadView,
} from '@/services/types';
import { persistedStores } from '@/store';
import { usePlanStore } from '@/store/plan';
import { useSession } from '@/store/session';
import { usePrefs } from '@/store/prefs';
import { useSocial, type SocialState } from '@/store/social';
import type {
  Challenge,
  DeviceId,
  HealthDay,
  Message,
  Thread,
  User,
  XpEntry,
} from '@/types/models';

import { buildPulse } from './pulse';
import { found, network, onePage, read, ServiceError, wait, write } from './network';
import { createPlanServices } from './plan';
import { createInsights } from './insights';
import { newId, now } from './ids';
import { createAuth, signInAsDemo } from './auth';
import { world } from './world';

type FlagKey = {
  [K in keyof SocialState]: SocialState[K] extends Record<string, boolean> ? K : never;
}[keyof SocialState];

const MAX_RECENT = 8;

const setFlag = (key: FlagKey, id: string, on: boolean) =>
  write(() => useSocial.setState((s) => ({ [key]: { ...s[key], [id]: on } })));

const addXp = (reason: XpEntry['reason']) =>
  useSocial.setState((s) => ({
    xp: [...s.xp, { id: newId('xp'), reason, amount: XP[reason], createdAt: now() }],
  }));

const STORY_HOURS = 24;
const isLive = (createdAt: string) =>
  differenceInHours(new Date(), new Date(createdAt)) < STORY_HOURS;

/** How many communities gain points with what the user does. */
const myCommunities = () => {
  const { communities, me } = world();
  return communities.filter((c) => c.memberIds.includes(me.id)).length;
};

const notInDemo = () => Promise.reject(new ServiceError('not_allowed'));
const PAGE_SIZE = 12;
const COMMUNITY_POSTS = 24;
const DEVICES: DeviceId[] = ['apple_health', 'health_connect', 'garmin', 'whoop', 'oura'];

/** How long ago the device of the demo sent data. */
const DEMO_SYNC_MINUTES = 18;

function claimPaywall(trigger: PaywallTrigger): boolean {
  const { isPro, paywallsShown } = usePlanStore.getState();
  if (isPro || paywallsShown[trigger]) return false;
  usePlanStore.setState({ paywallsShown: { ...paywallsShown, [trigger]: true } });
  return true;
}

const isConnected = (id: DeviceId) => {
  const changed = usePlanStore.getState().devices[id];
  if (changed) return changed === 'connected';
  const { seed, isDemo } = world();
  return isDemo && (seed.connectedDevices as DeviceId[]).includes(id);
};

function healthHistory(days: number): HealthDay[] {
  if (!DEVICES.some(isConnected)) return [];
  const { seed, isDemo, me } = world();
  const { recovery } = usePlanStore.getState();
  const mine = recovery ?? 55 + (hash(me.id) % 35);
  const all = isDemo && recovery === null ? seed.health : buildHealth(new Date(), mine, me.id);
  return all.filter((d) => differenceInCalendarDays(new Date(), new Date(d.date)) < days);
}

function viewChallenge(challenge: Challenge): ChallengeView {
  const { me, user, social, community, posts } = world();
  const owner = community(challenge.communityId);
  const seeded = challenge.progress.find((p) => p.userId === me.id);
  const joined =
    owner.memberIds.includes(me.id) && (social.challenges[challenge.id] ?? Boolean(seeded));
  // Workouts registered in the app add to the progress the watch had already sent.
  const registered = social.activities
    .filter((a) => a.startedAt >= challenge.startsAt && a.startedAt <= challenge.endsAt)
    .filter((a) => a.sport === challenge.sport)
    .reduce((sum, a) => {
      if (challenge.unit === 'km') return sum + (a.distanceKm ?? 0);
      return sum + (challenge.unit === 'h' ? a.durationSec / 3600 : 1);
    }, 0);
  const added = Math.max(0, registered - (challenge.alreadyDone ?? 0));
  const myProgress = joined ? (seeded?.value ?? 0) + added : 0;
  const ranking = challenge.progress
    .filter((p) => p.userId !== me.id)
    .map((p) => ({ user: user(p.userId), value: p.value }));
  if (joined) ranking.push({ user: me, value: myProgress });
  return {
    ...challenge,
    community: owner,
    communityProgress: challenge.communityProgress + (joined ? added : -(seeded?.value ?? 0)),
    joined,
    myProgress,
    isDone: joined && myProgress >= challenge.goal,
    isShared: posts.some(
      (p) =>
        p.type === 'achievement' &&
        p.challengeId === challenge.id &&
        p.createdAt >= challenge.startsAt,
    ),
    isOver: new Date(challenge.endsAt) < new Date(),
    ranking: ranking.sort((a, b) => b.value - a.value),
  };
}

/** Gives the XP of the challenges that just reached the goal, once each. Returns their ids. */
function settleChallenges(): string[] {
  const { challenges, social } = world();
  const done = challenges
    .map(viewChallenge)
    .filter((c) => c.isDone && social.challengesDone[c.id] !== c.startsAt);
  done.forEach(({ id, startsAt }) => {
    useSocial.setState((s) => ({ challengesDone: { ...s.challengesDone, [id]: startsAt } }));
    addXp('challenge');
  });
  return done.map((c) => c.id);
}

/** My points of the last 30 days, from the workouts and check-ins in the app. */
function myRecentPoints(): number {
  const { me, activities, social, seed } = world();
  const hours = activities
    .filter((a) => a.userId === me.id && isRecent(a.startedAt))
    .reduce((sum, a) => sum + a.durationSec / 3600, 0);
  const past = seed.posts.filter((p) => p.type === 'checkin' && p.authorId === me.id);
  const checkins = [...past.map((p) => p.createdAt), ...Object.values(social.checkins)];
  return Math.round(
    pointsFor({ hours, checkins: checkins.filter((date) => isRecent(date)).length }),
  );
}

/** 1:1 threads the user starts get a predictable id, so nothing has to be stored for them. */
/** Prefix of the conversations the person starts. */
const DIRECT = 't_with_';
const directThreadId = (userId: string) => `${DIRECT}${userId}`;

const allMessages = () => {
  const { seed, social, isDemo } = world();
  return [...(isDemo ? seed.messages : []), ...social.messages];
};

/** Who leaves a community leaves its conversation too. */
const isInGroup = ({ communityId }: Thread) => {
  const { me, community } = world();
  return !communityId || community(communityId).memberIds.includes(me.id);
};

/** Any conversation the person can open, including a 1:1 one with nothing written yet. */
function threadInfo(id: string): ThreadInfo {
  const { seed, social, me, user, community, isDemo } = world();
  const other = id.startsWith(DIRECT) ? user(id.slice(DIRECT.length)) : null;
  const thread: Thread = other
    ? { id, memberIds: [me.id, other.id], unread: 0 }
    : found(isDemo ? seed.threads.find((t) => t.id === id && isInGroup(t)) : undefined);
  const members = thread.memberIds.filter((member) => member !== me.id).map(user);
  const readAt = social.threadsReadAt[id];
  const arrived = social.messages.filter(
    (m) => m.threadId === id && m.authorId !== me.id && (!readAt || m.createdAt > readAt),
  ).length;
  return {
    ...thread,
    unread: (readAt ? 0 : thread.unread) + arrived,
    members,
    title: thread.communityId ? community(thread.communityId).name : members[0].name,
  };
}

function allThreads(): ThreadView[] {
  const messages = allMessages();
  const left = new Set(
    world()
      .seed.threads.filter((t) => !isInGroup(t))
      .map((t) => t.id),
  );
  return [...new Set(messages.map((m) => m.threadId))]
    .filter((id) => !left.has(id))
    .map((id) => ({
      ...threadInfo(id),
      lastMessage: messages
        .filter((m) => m.threadId === id)
        .reduce((a, b) => (b.createdAt >= a.createdAt ? b : a)),
    }))
    .sort((a, b) => b.lastMessage.createdAt.localeCompare(a.lastMessage.createdAt));
}

function viewMessage(message: Message, isSeen: boolean): MessageView {
  const { me, user, social, activities, events, posts, viewPost, communities } = world();
  const { kind, id } = message.attachment ?? {};
  const post = kind === 'post' ? posts.find((p) => p.id === id) : undefined;
  return {
    ...message,
    author: user(message.authorId),
    isMine: message.authorId === me.id,
    isSeen,
    reaction: social.messageReactions[message.id],
    activity: kind === 'activity' ? activities.find((a) => a.id === id) : undefined,
    event: kind === 'event' ? events.find((e) => e.id === id) : undefined,
    post: post && viewPost(post),
    community: kind === 'community' ? communities.find((c) => c.id === id) : undefined,
  };
}

const chatListeners = new Set<(event: ChatEvent) => void>();
const tellChat = (event: ChatEvent) => chatListeners.forEach((listener) => listener(event));
/** Answers on their way, by thread. */
const pendingReplies = new Map<string, ReturnType<typeof setTimeout>[]>();
const dropReplies = () => {
  pendingReplies.forEach((timers) => timers.forEach(clearTimeout));
  pendingReplies.clear();
};

/** Some people type for a moment and answer. Two messages in a row get one answer. */
function scheduleReply(threadId: string, message: Message) {
  const { members } = threadInfo(threadId);
  const before = useSocial
    .getState()
    .messages.filter((m) => m.threadId === threadId && m.authorId !== message.authorId).length;
  const reply = replyTo(
    members.map((m) => m.id),
    message,
    before,
  );
  if (!reply) return;
  pendingReplies.get(threadId)?.forEach(clearTimeout);
  const typing = () => tellChat({ type: 'typing', threadId, userId: reply.authorId });
  const answer = () => {
    pendingReplies.delete(threadId);
    const arrived: Message = { ...reply, id: newId('msg'), threadId, createdAt: now() };
    useSocial.setState((s) => ({ messages: [...s.messages, arrived] }));
    tellChat({ type: 'message', threadId });
  };
  pendingReplies.set(threadId, [
    setTimeout(typing, network.replyMs * 0.35),
    setTimeout(answer, network.replyMs),
  ]);
}

/** What only exists with a server. */
const closed = () => Promise.reject(new ServiceError('not_allowed'));

export const mockServices: Services = {
  auth: createAuth({ onSignOut: dropReplies }),

  user: {
    // The demo keeps them in the phone.
    prefs: () => Promise.resolve(usePrefs.getState()),
    reportError: () => Promise.resolve(),
    setPrefs: () => Promise.resolve(),
    me: () => read(() => world().viewUser(world().me)),
    byId: (id) => read(() => world().viewUser(world().user(id))),
    update: (changes) =>
      write(() => useSession.setState((s) => ({ profile: { ...s.profile, ...changes } }))),
    streak: () =>
      read(() => {
        const { activities, me } = world();
        return streakDays(
          activities.filter((a) => a.userId === me.id),
          new Date(),
        );
      }),
    xpHistory: () =>
      read(() => {
        const { seed, social, isDemo } = world();
        return [...social.xp, ...(isDemo ? seed.xpHistory : [])].sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        );
      }),
    recommend: (userId, text) =>
      write(() => {
        const { me, viewUser, user, social } = world();
        if (viewUser(user(userId)).connection !== 'connected') {
          throw new ServiceError('not_allowed');
        }
        const recommendation = text.trim()
          ? {
              id: social.recommendations[userId]?.id ?? newId('rec'),
              authorId: me.id,
              text: text.trim(),
              createdAt: now(),
            }
          : undefined;
        useSocial.setState((s) => ({
          recommendations: { ...s.recommendations, [userId]: recommendation },
        }));
      }),
  },

  insights: createInsights(healthHistory),

  feed: {
    list: (tab, cursor) =>
      read(() => {
        const { posts, me, social, viewPost } = world();
        const circle = new Set([me.id, ...me.followingIds, ...me.connectionIds]);
        const all = posts
          .filter((p) => !social.muted[p.authorId])
          .filter((p) => tab === 'forYou' || circle.has(p.authorId));
        const start = Number(cursor ?? 0);
        const end = start + PAGE_SIZE;
        return {
          items: all.slice(start, end).map(viewPost),
          nextCursor: end < all.length ? String(end) : null,
        };
      }),
    byId: (id) => read(() => world().viewPost(found(world().posts.find((p) => p.id === id)))),
    byAuthor: (userId) =>
      read(() => {
        const { posts, user, viewPost } = world();
        const { id } = user(userId);
        return posts.filter((p) => p.authorId === id).map(viewPost);
      }),
    setKudos: (id, on, reaction) =>
      write(() =>
        useSocial.setState((s) => ({
          kudos: { ...s.kudos, [id]: on },
          reactions: { ...s.reactions, [id]: on ? reaction : undefined },
        })),
      ),
    setSaved: (id, on) => setFlag('savedPosts', id, on),
    hide: (id) => setFlag('hiddenPosts', id, true),
    mute: (userId, on) => setFlag('muted', userId, on),
    muted: () =>
      read(() => {
        const { others, social } = world();
        return others.filter(({ id }) => social.muted[id]);
      }),
    saved: () =>
      read(() => {
        const { posts, viewPost } = world();
        return posts.map(viewPost).filter((p) => p.isSaved);
      }),
    edit: (id, text) =>
      write(() =>
        useSocial.setState((s) => ({
          posts: s.posts.map((p) => (p.id === id ? { ...p, text, editedAt: now() } : p)),
        })),
      ),
    // What came with the demo is not in the store, so it is hidden instead.
    remove: (id) =>
      write(() =>
        useSocial.setState((s) => ({
          posts: s.posts.filter((p) => p.id !== id),
          hiddenPosts: { ...s.hiddenPosts, [id]: true },
        })),
      ),
    publish: (input) =>
      write(() => {
        const post = {
          ...input,
          id: newId('p'),
          authorId: world().me.id,
          createdAt: now(),
          kudosCount: 0,
        };
        useSocial.setState((s) => ({ posts: [...s.posts, post] }));
        return post;
      }),
    comments: (postId) =>
      read(() => {
        const { comments, user, social, me } = world();
        const all = comments
          .filter((c) => c.postId === postId)
          .map((c) => {
            const isLiked = Boolean(social.likedComments[c.id]);
            return {
              ...c,
              author: user(c.authorId),
              isMine: c.authorId === me.id,
              isLiked,
              likes: c.likes + Number(isLiked),
            };
          })
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        return onePage(all);
      }),
    addComment: (postId, text, replyToId) =>
      write(() => {
        const { me } = world();
        const comment = {
          id: newId('cm'),
          postId,
          authorId: me.id,
          text: text.trim(),
          createdAt: now(),
          likes: 0,
          replyToId,
        };
        useSocial.setState((s) => ({ comments: [...s.comments, comment] }));
      }),
    removeComment: (id) =>
      write(() => useSocial.setState((s) => ({ comments: s.comments.filter((c) => c.id !== id) }))),
    setCommentLike: (id, on) => setFlag('likedComments', id, on),
    stories: () =>
      read(() => {
        const { seed, social, me, user } = world();
        const mine = social.stories.filter((frame) => isLive(frame.createdAt));
        const others = seed.stories
          .filter((s) => !social.muted[s.userId])
          .map((s) => ({
            ...s,
            seen: s.seen || Boolean(social.seenStories[s.userId]),
            author: user(s.userId),
            isMine: false,
          }))
          .sort((a, b) => Number(a.seen) - Number(b.seen));
        if (mine.length === 0) return others;
        const seen = Boolean(social.seenStories[me.id]);
        return [{ userId: me.id, frames: mine, seen, author: me, isMine: true }, ...others];
      }),
    addStory: (input) =>
      write(() => {
        const { me } = world();
        const frame = { ...input, id: newId('s'), createdAt: now() };
        useSocial.setState((s) => ({
          stories: [...s.stories.filter((f) => isLive(f.createdAt)), frame],
          seenStories: { ...s.seenStories, [me.id]: false },
        }));
      }),
    removeStory: (frameId) =>
      write(() =>
        useSocial.setState((s) => ({ stories: s.stories.filter((f) => f.id !== frameId) })),
      ),
    markStorySeen: (userId) => setFlag('seenStories', userId, true),
  },

  activity: {
    byUser: (userId) =>
      read(() => {
        const { activities, user } = world();
        const { id } = user(userId);
        return activities.filter((a) => a.userId === id);
      }),
    byId: (id) =>
      read(() => {
        const { activities, posts, others, me, user, viewPost } = world();
        const activity = found(activities.find((a) => a.id === id));
        const stored = posts.find((p) => p.type === 'workout' && p.activityId === id);
        const post = stored && viewPost(stored);
        // Someone else's private workout has no post and must not open by its link.
        if (!post && activity.visibility !== 'public' && activity.userId !== me.id) {
          throw new ServiceError('not_found');
        }
        const known = createRandom(`kudos:${id}`).sample(
          others.filter((u) => u.id !== activity.userId),
          Math.min(8, stored?.kudosCount ?? 0),
        );
        const mine = activities.filter(
          (a) =>
            a.userId === me.id &&
            a.id !== id &&
            a.sport === activity.sport &&
            (activity.userId !== me.id || a.startedAt < activity.startedAt),
        );
        const size = (a: (typeof activities)[number]) => a.distanceKm ?? a.durationSec;
        const isSimilar = (a: (typeof activities)[number]) =>
          Math.abs(size(a) / size(activity) - 1) <= 0.15;
        return {
          ...activity,
          author: user(activity.userId),
          isMine: activity.userId === me.id,
          post,
          kudosFrom: post?.hasKudos ? [me, ...known] : known,
          previous: mine.find(isSimilar) ?? mine[0],
        };
      }),
    create: ({ isExact: _, ...input }) =>
      write(() => {
        const { me } = world();
        const activity = { ...input, id: newId('a'), userId: me.id };
        const post =
          input.visibility === 'private'
            ? null
            : {
                id: newId('p'),
                type: 'workout' as const,
                authorId: me.id,
                activityId: activity.id,
                createdAt: now(),
                text: input.description,
                kudosCount: 0,
              };
        useSocial.setState((s) => ({
          activities: [...s.activities, activity],
          posts: post ? [...s.posts, post] : s.posts,
        }));
        addXp('workout');
        return {
          activity,
          post,
          communities: myCommunities(),
          completed: settleChallenges(),
          xp: XP.workout,
        };
      }),
    remove: (id) =>
      write(() =>
        useSocial.setState((s) => ({
          activities: s.activities.filter((a) => a.id !== id),
          posts: s.posts.filter((p) => p.type !== 'workout' || p.activityId !== id),
        })),
      ),
    // The demo has no GPS.
    setRouteShared: () => write(() => undefined),
  },

  event: {
    list: (filter = {}) =>
      read(() =>
        onePage(
          world()
            .events.filter((e) => differenceInCalendarDays(new Date(e.startsAt), new Date()) >= 0)
            .filter((e) => !filter.communityId || e.communityId === filter.communityId)
            .filter((e) => !filter.city || e.city === filter.city)
            .filter((e) => !filter.sport || e.sport === filter.sport)
            .filter((e) => !filter.freeOnly || e.lots.some((lot) => lot.price === 0))
            .map(world().viewEvent)
            .filter((e) => !filter.connectionsOnly || e.connectionsGoing.length > 0),
        ),
      ),
    byId: (id) => read(() => world().viewEvent(world().event(id))),
    agenda: () =>
      read(() =>
        world()
          .events.map(world().viewEvent)
          .filter((e) => e.isGoing || e.isSaved),
      ),
    setGoing: (id, on) =>
      write(() =>
        useSocial.setState((s) => {
          const registrations = { ...s.registrations };
          if (!on) delete registrations[id];
          return { going: { ...s.going, [id]: on }, registrations };
        }),
      ),
    setSaved: (id, on) => setFlag('savedEvents', id, on),
    people: (id) =>
      read(() => {
        const { event, user, me } = world();
        const rank = (u: string) => (u === me.id ? 0 : me.connectionIds.includes(u) ? 1 : 2);
        return [...event(id).goingIds].sort((a, b) => rank(a) - rank(b)).map(user);
      }),
    // Nothing is charged in the demo.
    register: (id, lotId) =>
      write(() => {
        const lot = found(
          world()
            .event(id)
            .lots.find((l) => l.id === lotId),
        );
        if (lot.soldOut) throw new ServiceError('not_allowed');
        useSocial.setState((s) => ({
          going: { ...s.going, [id]: true },
          registrations: { ...s.registrations, [id]: lotId },
        }));
        return { status: 'confirmed' as const };
      }),
    checkIn: (id) =>
      write(() => {
        const { event, viewEvent } = world();
        const target = viewEvent(event(id));
        if (!isSameDay(new Date(target.startsAt), new Date()))
          throw new ServiceError('not_allowed');
        if (!target.checkedInAt) {
          useSocial.setState((s) => ({
            going: { ...s.going, [id]: true },
            checkins: { ...s.checkins, [id]: now() },
          }));
          addXp('checkin');
        }
        return { status: 'done' as const, communities: myCommunities() };
      }),
    checkInCode: () => read(() => ({ token: 'demo', digits: '000000', expiresAt: now() })),
    refund: () => notInDemo(),
    selling: () => read(() => ({ isOpen: true, isReady: true, feePercent: 10 })),
    startSelling: () => read(() => ({ isReady: true })),
    cancel: (id) =>
      write(() =>
        useSocial.setState((s) => ({
          events: s.events.map((e) => (e.id === id ? { ...e, isCancelled: true } : e)),
        })),
      ),
    shareCheckIn: (id) =>
      write(() => {
        const { event, viewEvent, me } = world();
        const target = viewEvent(event(id));
        if (!target.checkedInAt) throw new ServiceError('not_allowed');
        if (target.isCheckInShared) return;
        const post = {
          id: newId('p'),
          type: 'checkin' as const,
          authorId: me.id,
          eventId: id,
          withIds: target.connectionsGoing.slice(0, 4).map((u) => u.id),
          points: POINTS_PER_CHECKIN,
          createdAt: now(),
          kudosCount: 0,
        };
        useSocial.setState((s) => ({ posts: [...s.posts, post] }));
      }),
    create: ({ price, radiusM: _radius, ...input }) =>
      write(() => {
        const { me, community } = world();
        const { city, founderId } = community(input.communityId);
        if (founderId !== me.id) throw new ServiceError('not_allowed');
        const id = newId('e');
        const event = {
          ...input,
          id,
          city,
          rules: [],
          kit: [],
          lots: [
            {
              id: `${id}_lot1`,
              name: price === 0 ? copy.events.free : copy.events.lot(1),
              price,
              soldOut: false,
            },
          ],
          goingIds: [me.id],
          goingCount: 1,
          featured: false,
        };
        useSocial.setState((s) => ({ events: [...s.events, event] }));
        return event;
      }),
  },

  community: {
    list: (filter = {}) =>
      read(() =>
        world()
          .communities.filter((c) => !filter.city || c.city === filter.city)
          .filter((c) => !filter.sport || c.sports.includes(filter.sport))
          .map(world().viewCommunity)
          .filter((c) => !filter.mine || c.role !== null),
      ),
    byId: (id) => read(() => world().viewCommunity(world().community(id))),
    // Nobody else uses the demo, so nobody asks to join.
    pending: () => read(() => []),
    answerMember: () => write(() => undefined),
    setModerator: () => write(() => undefined),
    members: (id) => read(() => world().community(id).memberIds.map(world().user)),
    ranking: (city) => read(() => world().ranking(city)),
    leaderboard: (id) =>
      read(() => {
        const { community, me, user, social, ranking } = world();
        const target = community(id);
        // One created in the app only has what came after it, as in the ranking of the city.
        const isNew = social.communities.some((c) => c.id === id);
        const mine = isNew
          ? Math.round(found(ranking(target.city).find((r) => r.community.id === id)).points)
          : myRecentPoints();
        return target.memberIds
          .map((userId) => ({
            user: user(userId),
            points: userId === me.id ? mine : memberPoints(target, userId),
          }))
          .sort((a, b) => b.points - a.points);
      }),
    posts: (id) =>
      read(() => {
        const { community, me, posts, viewPost, social } = world();
        const { memberIds, sports, isPrivate } = community(id);
        if (isPrivate && !memberIds.includes(me.id)) return [];
        return posts
          .map(viewPost)
          .filter((p) => {
            if (social.muted[p.authorId]) return false;
            if (p.type === 'community') return p.communityId === id;
            if (p.type === 'checkin') return p.event?.communityId === id;
            const sport = p.activity?.sport ?? ('sport' in p ? p.sport : undefined);
            return sport !== undefined && sports.includes(sport) && memberIds.includes(p.authorId);
          })
          .slice(0, COMMUNITY_POSTS);
      }),
    setMember: (id, on) =>
      write(() => {
        const { community, me, challenges } = world();
        const { founderId, isPrivate, memberIds } = community(id);
        // A founder cannot leave the community without an owner.
        if (!on && founderId === me.id) throw new ServiceError('not_allowed');
        const asks = on && isPrivate && !memberIds.includes(me.id);
        // Coming back later does not bring the old challenges along.
        const left = on ? [] : challenges.filter((c) => c.communityId === id);
        useSocial.setState((s) => ({
          challenges: { ...s.challenges, ...Object.fromEntries(left.map((c) => [c.id, false])) },
          joinRequests: { ...s.joinRequests, [id]: asks },
          memberships: asks ? s.memberships : { ...s.memberships, [id]: on },
        }));
      }),
    create: (input) =>
      write(() => {
        const { me, communities } = world();
        const community = {
          ...input,
          id: newId('c'),
          founderId: me.id,
          moderatorIds: [],
          memberIds: [me.id],
          memberCount: 1,
          activeMembers: 1,
          points: 0,
          previousPosition: communities.filter((c) => c.city === input.city).length + 1,
        };
        useSocial.setState((s) => ({ communities: [...s.communities, community] }));
        addXp('community');
        return community;
      }),
    update: (id, input) =>
      write(() => {
        const { me, community } = world();
        if (community(id).founderId !== me.id) throw new ServiceError('not_allowed');
        useSocial.setState((s) => ({ communityEdits: { ...s.communityEdits, [id]: input } }));
      }),
    challenges: (communityId) =>
      read(() =>
        world()
          .challenges.filter((c) => !communityId || c.communityId === communityId)
          .map(viewChallenge),
      ),
    challengeById: (id) =>
      read(() => viewChallenge(found(world().challenges.find((c) => c.id === id)))),
    setChallengeJoined: (id, on) =>
      write(() => {
        const { me, challenges, community } = world();
        const owner = community(found(challenges.find((c) => c.id === id)).communityId);
        const isMember = owner.memberIds.includes(me.id);
        if (on && !isMember && owner.isPrivate) throw new ServiceError('not_allowed');
        useSocial.setState((s) => ({
          challenges: { ...s.challenges, [id]: on },
          memberships: on && !isMember ? { ...s.memberships, [owner.id]: true } : s.memberships,
        }));
        return { completed: on && settleChallenges().includes(id) };
      }),
    createChallenge: (input) =>
      write(() => {
        const { me, community } = world();
        const { founderId, activeMembers } = community(input.communityId);
        if (founderId !== me.id) throw new ServiceError('not_allowed');
        const challenge = {
          ...input,
          id: newId('ch'),
          communityGoal: input.goal * activeMembers,
          communityProgress: 0,
          progress: [{ userId: me.id, value: 0 }],
        };
        // Workouts from before it existed do not count, so everyone starts from zero.
        const alreadyDone = viewChallenge(challenge).myProgress;
        const created = { ...challenge, alreadyDone };
        useSocial.setState((s) => ({ newChallenges: [...s.newChallenges, created] }));
        return created;
      }),
  },

  connection: {
    suggestions: (filter = {}) =>
      read(() => {
        const { others, me, viewUser } = world();
        const affinity = (u: User) =>
          Number(u.city === me.city) * 3 +
          Number(u.neighborhood === me.neighborhood) * 2 +
          u.sports.filter((s) => me.sports.includes(s)).length * 2 +
          Number(u.times.some((t) => me.times.includes(t))) +
          Number(u.level === me.level);
        return onePage(
          others
            .map(viewUser)
            .filter((u) => u.connection === 'none' || u.connection === 'sent')
            .filter((u) => !filter.sport || u.sports.includes(filter.sport))
            .filter((u) => !filter.level || u.level === filter.level)
            .filter((u) => !filter.city || u.city === filter.city)
            .sort((a, b) => affinity(b) - affinity(a) || a.name.localeCompare(b.name)),
        );
      }),
    requests: () =>
      read(() => {
        const { others, viewUser } = world();
        return others.map(viewUser).filter((u) => u.connection === 'received');
      }),
    network: () =>
      read(() => {
        const { others, viewUser } = world();
        return others.map(viewUser).filter((u) => u.connection === 'connected');
      }),
    request: (id) =>
      write(() =>
        useSocial.setState((s) => ({ connections: { ...s.connections, [id]: 'sent' as const } })),
      ),
    remove: (id) =>
      write(() =>
        useSocial.setState((s) => ({ connections: { ...s.connections, [id]: 'none' as const } })),
      ),
    answer: (id, accept) =>
      write(() =>
        useSocial.setState((s) => ({
          connections: {
            ...s.connections,
            [id]: accept ? ('connected' as const) : ('none' as const),
          },
          following: accept ? { ...s.following, [id]: true } : s.following,
        })),
      ),
    setFollowing: (id, on) => setFlag('following', id, on),
  },

  message: {
    threads: () => read(allThreads),
    thread: (id) => read(() => threadInfo(id)),
    messages: (threadId) =>
      read(() => {
        const { me } = world();
        const mine = allMessages()
          .filter((m) => m.threadId === threadId)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        const written = new Set(useSocial.getState().messages.map((m) => m.id));
        const lastAnswer = mine.findLastIndex((m) => m.authorId !== me.id);
        // What came with the demo is old: everyone has seen it.
        return onePage(mine.map((m, i) => viewMessage(m, !written.has(m.id) || i < lastAnswer)));
      }),
    send: (threadId, text, attachment) =>
      write(() => {
        threadInfo(threadId); // Fails when there is no such conversation.
        const message: Message = {
          id: newId('msg'),
          threadId,
          authorId: world().me.id,
          text: text.trim(),
          attachment,
          createdAt: now(),
        };
        useSocial.setState((s) => ({ messages: [...s.messages, message] }));
        scheduleReply(threadId, message);
      }),
    react: (id, reaction) =>
      write(() =>
        useSocial.setState((s) => ({
          messageReactions: { ...s.messageReactions, [id]: reaction },
        })),
      ),
    remove: (id) =>
      write(() => useSocial.setState((s) => ({ messages: s.messages.filter((m) => m.id !== id) }))),
    answerRequest: () => write(() => undefined),
    typing: () => undefined,
    listen: (onEvent) => {
      chatListeners.add(onEvent);
      return () => chatListeners.delete(onEvent);
    },
    markRead: (id) =>
      write(() =>
        useSocial.setState((s) => ({ threadsReadAt: { ...s.threadsReadAt, [id]: now() } })),
      ),
    threadWith: (userId) =>
      read(() => {
        const existing = allThreads().find((t) => !t.communityId && t.memberIds.includes(userId));
        return existing?.id ?? directThreadId(world().user(userId).id);
      }),
  },

  ...createPlanServices(() => healthHistory(1)[0]),

  health: {
    devices: () =>
      read(() =>
        DEVICES.map((id) => ({
          id,
          status: isConnected(id) ? ('connected' as const) : ('disconnected' as const),
          lastSync: isConnected(id)
            ? (usePlanStore.getState().syncedAt[id] ??
              subMinutes(new Date(), DEMO_SYNC_MINUTES).toISOString())
            : null,
        })),
      ),
    connect: async (id, onStatus) => {
      onStatus('connecting');
      await wait(network.maxMs * 1.5);
      onStatus('importing');
      await wait(network.maxMs * 3);
      await write(() =>
        usePlanStore.setState((s) => ({
          devices: { ...s.devices, [id]: 'connected' as const },
          syncedAt: { ...s.syncedAt, [id]: now() },
        })),
      );
      onStatus('connected');
    },
    disconnect: (id) =>
      write(() =>
        usePlanStore.setState((s) => ({
          devices: { ...s.devices, [id]: 'disconnected' as const },
        })),
      ),
    // Only a real connection leaves the app and comes back.
    finishConnect: () => Promise.reject(new ServiceError('not_allowed')),
    sync: async () => false,
    workouts: () =>
      read(() => {
        if (!DEVICES.some(isConnected)) return null;
        const { me, social } = world();
        const imported = new Set(social.activities.map((a) => a.startedAt));
        return buildWatchWorkouts(me, new Date()).filter((w) => !imported.has(w.startedAt));
      }),
    history: (days) => read(() => healthHistory(days)),
    simulateRecovery: (recovery) => write(() => usePlanStore.setState({ recovery })),
  },

  pro: {
    isPro: () => read(() => usePlanStore.getState().isPro),
    offer: () =>
      read(() => ({ monthly: PRO_PRICING.monthly, yearly: PRO_PRICING.yearly, trialDays: 7 })),
    // Nothing to pay in the demo: `setPro` turns it on.
    checkout: () => notInDemo(),
    restore: () => read(() => false),
    manage: () => notInDemo(),
    subscription: () => read(() => null),
    setPro: (isPro) => write(() => usePlanStore.setState({ isPro })),
    claimPaywall: (trigger) => write(() => claimPaywall(trigger)),
    claimDuePaywall: (triggers) =>
      write(() => {
        // Only what was done in the app counts: the demo account starts with a race and a watch.
        const isDue: Record<DueTrigger, boolean> = {
          goal_race: useSession.getState().profile.goal?.kind === 'race',
          first_recovery: Object.values(usePlanStore.getState().devices).includes('connected'),
          challenge_done: useSocial.getState().xp.some(({ reason }) => reason === 'challenge'),
        };
        return triggers.find((trigger) => isDue[trigger] && claimPaywall(trigger)) ?? null;
      }),
  },

  notification: {
    list: () =>
      read(() => {
        const { seed, social, isDemo, user, viewUser } = world();
        return onePage(
          (isDemo ? seed.notifications : []).map((n) => ({
            ...n,
            read: n.read || Boolean(social.readNotifications[n.id]),
            actor: n.actorId ? viewUser(user(n.actorId)) : undefined,
          })),
        );
      }),
    markRead: (id) => setFlag('readNotifications', id, true),
    markAllRead: () =>
      write(() =>
        useSocial.setState({
          readNotifications: Object.fromEntries(getSeed().notifications.map((n) => [n.id, true])),
        }),
      ),
    // Nobody sends anything to the demo.
    register: () => Promise.resolve(),
  },

  search: {
    search: (query) =>
      read(() => {
        const q = plain(query);
        if (!q) return { people: [], communities: [], events: [], posts: [] };
        const {
          others,
          communities,
          events,
          posts,
          social,
          viewPost,
          viewUser,
          viewCommunity,
          viewEvent,
        } = world();
        const has = (...texts: (string | undefined)[]) =>
          texts.some((t) => t && plain(t).includes(q));
        return {
          people: others
            .filter((u) =>
              has(u.name, u.headline, u.neighborhood, ...u.sports.map((id) => sports[id].name)),
            )
            .map(viewUser),
          communities: communities
            .filter((c) =>
              has(c.name, c.neighborhood, c.description, ...c.sports.map((id) => sports[id].name)),
            )
            .map(viewCommunity),
          events: events
            .filter((e) => has(e.name, e.neighborhood, e.venue, sports[e.sport].name))
            .map(viewEvent),
          posts: posts
            .filter((p) => !social.hiddenPosts[p.id] && !social.muted[p.authorId])
            .map(viewPost)
            .filter((p) =>
              has(
                p.text,
                'title' in p ? p.title : undefined,
                p.activity?.title,
                p.activity && sports[p.activity.sport].name,
                p.author.name,
              ),
            )
            .slice(0, 20),
        };
      }),
    recent: () => read(() => useSocial.getState().recentSearches),
    remember: (query) =>
      write(() =>
        useSocial.setState(({ recentSearches }) => ({
          recentSearches: [
            query.trim(),
            ...recentSearches.filter((other) => plain(other) !== plain(query)),
          ].slice(0, MAX_RECENT),
        })),
      ),
    forget: (query) =>
      write(() =>
        useSocial.setState(({ recentSearches }) => ({
          recentSearches: query ? recentSearches.filter((other) => other !== query) : [],
        })),
      ),
  },

  news: {
    pulse: () => read(() => buildPulse(world(), new Date(), TRENDS)),
    list: () => read(() => getSeed().news),
    byId: (id) => read(() => found(getSeed().news.find((n) => n.id === id))),
  },

  photo: {
    // The demo chooses among its own pictures.
    upload: () => Promise.reject(new ServiceError('not_allowed')),
    links: () => Promise.resolve({}),
  },

  safety: {
    // The demo has no moderators: what is reported only leaves the screen.
    report: (target, id) =>
      write(() => {
        if (target === 'post')
          useSocial.setState((s) => ({ hiddenPosts: { ...s.hiddenPosts, [id]: true } }));
      }),
    block: (id) =>
      write(() =>
        useSocial.setState((s) => ({
          muted: { ...s.muted, [id]: true },
          connections: { ...s.connections, [id]: 'none' as const },
          following: { ...s.following, [id]: false },
        })),
      ),
    unblock: (id) => setFlag('muted', id, false),
    blocked: () => read(() => []),
    decisions: () => read(() => []),
    appeal: closed,
  },

  // There is no team in the demo.
  team: {
    factor: closed,
    startFactor: closed,
    confirmFactor: closed,
    queue: closed,
    decide: closed,
    appeals: closed,
    answerAppeal: closed,
    log: closed,
    errors: closed,
    saveNews: closed,
    removeNews: closed,
  },

  restoreDemo: () =>
    write(() => {
      dropReplies();
      persistedStores.forEach((store) => store.reset());
      signInAsDemo();
    }),
};
