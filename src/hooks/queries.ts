import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type Query,
  type QueryKey,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import {
  services,
  type ActivityView,
  type CommentView,
  type CommunityView,
  type EventFilter,
  type EventView,
  type MessageView,
  type Page,
  type PeopleFilter,
  type PostView,
  type UserView,
} from '@/services';
import type { PaywallTrigger } from '@/config/pro';
import type { Period } from '@/lib/insights';
import type { DeviceStatus } from '@/store/plan';
import { usePrefs } from '@/store/prefs';
import { useTyping } from '@/store/typing';
import type { CityId, CommunityInput, DeviceId, Message, Reaction, SportId } from '@/types/models';

/* Reads. Screens use these hooks, never the services or the seeds. */

export const useMe = () => useQuery({ queryKey: ['me'], queryFn: services.user.me });
export const useUser = (id: string) =>
  useQuery({ queryKey: ['user', id], queryFn: () => services.user.byId(id) });
export const useStreak = () => useQuery({ queryKey: ['streak'], queryFn: services.user.streak });
export const useXpHistory = () => useQuery({ queryKey: ['xp'], queryFn: services.user.xpHistory });

/** Keeps the numbers in sight while another period loads. */
export const useInsights = (period: Period) =>
  useQuery({
    queryKey: ['insights', period],
    queryFn: () => services.insights.summary(period),
    placeholderData: keepPreviousData,
  });
export const useAdvancedInsights = (enabled: boolean) =>
  useQuery({ queryKey: ['advanced'], queryFn: services.insights.advanced, enabled });

export const useFeed = (tab: 'forYou' | 'following') =>
  useInfiniteQuery({
    queryKey: ['feed', tab],
    queryFn: ({ pageParam }) => services.feed.list(tab, pageParam),
    initialPageParam: 0,
    getNextPageParam: (page) => page.nextCursor,
  });
/** Pull to refresh: goes back to the first page instead of loading every page again. */
export function useRefreshHome() {
  const client = useQueryClient();
  return () => {
    client.setQueriesData<InfiniteData<Page<PostView>>>(
      { queryKey: ['feed'] },
      (data) => data && { pages: data.pages.slice(0, 1), pageParams: data.pageParams.slice(0, 1) },
    );
    return client.refetchQueries({ type: 'active' }, { throwOnError: true });
  };
}
/** After a network failure, one "try again" brings back everything that failed on the screen. */
export function useRetryFailed() {
  const client = useQueryClient();
  return () =>
    client.refetchQueries({ type: 'active', predicate: ({ state }) => state.status === 'error' });
}
export const usePost = (id: string) =>
  useQuery({ queryKey: ['post', id], queryFn: () => services.feed.byId(id) });
export const useUserPosts = (userId: string) =>
  useQuery({ queryKey: ['userPosts', userId], queryFn: () => services.feed.byAuthor(userId) });
export const useComments = (postId: string) =>
  useQuery({ queryKey: ['comments', postId], queryFn: () => services.feed.comments(postId) });
export const useStories = () => useQuery({ queryKey: ['stories'], queryFn: services.feed.stories });

export const useActivities = (userId: string) =>
  useQuery({ queryKey: ['activities', userId], queryFn: () => services.activity.byUser(userId) });
export const useActivity = (id: string) =>
  useQuery({ queryKey: ['activity', id], queryFn: () => services.activity.byId(id) });

export const useEvents = (filter: EventFilter = {}) =>
  useQuery({ queryKey: ['events', filter], queryFn: () => services.event.list(filter) });
export const useEvent = (id = '') =>
  useQuery({
    queryKey: ['event', id],
    queryFn: () => services.event.byId(id),
    enabled: id !== '',
  });
export const useEventPeople = (id: string) =>
  useQuery({ queryKey: ['eventPeople', id], queryFn: () => services.event.people(id) });
export const useAgenda = () => useQuery({ queryKey: ['agenda'], queryFn: services.event.agenda });

export const useCommunities = (filter: { city?: CityId; sport?: SportId; mine?: boolean } = {}) =>
  useQuery({ queryKey: ['communities', filter], queryFn: () => services.community.list(filter) });
export const useCommunity = (id: string) =>
  useQuery({ queryKey: ['community', id], queryFn: () => services.community.byId(id) });
export const useLeaderboard = (id: string) =>
  useQuery({ queryKey: ['leaderboard', id], queryFn: () => services.community.leaderboard(id) });
export const useCommunityPosts = (id: string) =>
  useQuery({ queryKey: ['communityPosts', id], queryFn: () => services.community.posts(id) });
export const useRanking = (city: CityId) =>
  useQuery({ queryKey: ['ranking', city], queryFn: () => services.community.ranking(city) });
export const useChallenges = (communityId?: string) =>
  useQuery({
    queryKey: ['challenges', communityId ?? 'all'],
    queryFn: () => services.community.challenges(communityId),
  });
export const useChallenge = (id: string) =>
  useQuery({ queryKey: ['challenge', id], queryFn: () => services.community.challengeById(id) });

export const useSuggestions = (filter: PeopleFilter = {}) =>
  useQuery({
    queryKey: ['suggestions', filter],
    queryFn: () => services.connection.suggestions(filter),
  });
export const useRequests = () =>
  useQuery({ queryKey: ['requests'], queryFn: services.connection.requests });
export const useNetwork = () =>
  useQuery({ queryKey: ['network'], queryFn: services.connection.network });

export const useThreads = () =>
  useQuery({ queryKey: ['threads'], queryFn: services.message.threads });
export const useThread = (id: string) =>
  useQuery({ queryKey: ['thread', id], queryFn: () => services.message.thread(id) });
export const useMessages = (threadId: string) =>
  useQuery({
    queryKey: ['messages', threadId],
    queryFn: () => services.message.messages(threadId),
  });

export const useWeek = () => useQuery({ queryKey: ['week'], queryFn: services.plan.week });
export const usePlanDays = (from: string, count: number) =>
  useQuery({
    queryKey: ['planDays', from, count],
    queryFn: () => services.plan.days(from, count),
  });
export const usePlanOverview = () =>
  useQuery({ queryKey: ['planOverview'], queryFn: services.plan.overview });
export const useCoachMessages = () =>
  useQuery({ queryKey: ['coach'], queryFn: services.coach.messages });
export const useDevices = () =>
  useQuery({ queryKey: ['devices'], queryFn: services.health.devices });
export const useHealth = (days: number) =>
  useQuery({ queryKey: ['health', days], queryFn: () => services.health.history(days) });
export const useWatchWorkouts = () =>
  useQuery({ queryKey: ['watchWorkouts'], queryFn: services.health.workouts });
export const useIsPro = () =>
  useQuery({ queryKey: ['pro'], queryFn: services.pro.isPro }).data ?? false;

/** Without the kinds the person turned off, so the bell does not count them either. */
export const useNotifications = () => {
  const silenced = usePrefs((s) => s.silenced);
  return useQuery({
    queryKey: ['notifications'],
    queryFn: services.notification.list,
    select: (all) => all.filter(({ kind }) => !silenced[kind]),
  });
};
export const usePulse = () => useQuery({ queryKey: ['pulse'], queryFn: services.news.pulse });
export const useSearch = (query: string) =>
  useQuery({
    queryKey: ['search', query],
    queryFn: () => services.search.search(query),
    enabled: query.trim().length > 0,
    // The last results stay while the next ones load.
    placeholderData: keepPreviousData,
  });
export const useRecentSearches = () =>
  useQuery({ queryKey: ['recent-searches'], queryFn: services.search.recent });

/* Writes. One action often touches several screens (a workout changes feed, profile, streak and
   ranking), so everything on screen is refreshed instead of listing keys by hand. */

function useAction<Input, Output>(action: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({ mutationFn: action, onSuccess: () => client.invalidateQueries() });
}

/** Changes a post in every list that shows it, before the refresh arrives. */
function patchPost(client: QueryClient, id: string, patch: (post: PostView) => PostView) {
  const apply = (post: PostView) => (post.id === id ? patch(post) : post);
  client.setQueriesData<InfiniteData<Page<PostView>>>(
    { queryKey: ['feed'] },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({ ...page, items: page.items.map(apply) })),
      },
  );
  ['userPosts', 'communityPosts'].forEach((key) =>
    client.setQueriesData<PostView[]>({ queryKey: [key] }, (posts) => posts?.map(apply)),
  );
  client.setQueriesData<ActivityView>(
    { queryKey: ['activity'] },
    (activity) => activity?.post && { ...activity, post: apply(activity.post) },
  );
  client.setQueryData<PostView>(['post', id], (post) => post && apply(post));
}

/** Cancelling the next page of the feed would leave the end of the list waiting forever. */
const isLoadingMore = ({ state }: Query) =>
  state.fetchStatus === 'fetching' && Boolean(state.fetchMeta?.fetchMore);
const isWhole = (query: Query) => !isLoadingMore(query);

interface PostToggle {
  id: string;
  on: boolean;
  reaction?: Reaction;
}

function usePostToggle(
  save: (toggle: PostToggle) => Promise<void>,
  patch: (post: PostView, toggle: PostToggle) => PostView,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: save,
    onMutate: async (toggle) => {
      // An older answer still on its way would undo the change on screen.
      await client.cancelQueries({ predicate: isWhole });
      let before: PostView | undefined;
      patchPost(client, toggle.id, (post) => {
        before ??= post;
        return patch(post, toggle);
      });
      return before;
    },
    onError: (_error, toggle, before) => {
      if (before) patchPost(client, toggle.id, () => before);
    },
    onSettled: (_data, error, toggle) => {
      void client.invalidateQueries({ predicate: isWhole });
      if (!client.isFetching({ predicate: isLoadingMore })) return;
      // The page on its way brings the older ones as they were before the change.
      void client
        .refetchQueries({ predicate: isLoadingMore }, { cancelRefetch: false })
        .then(() => {
          if (!error) patchPost(client, toggle.id, (post) => patch(post, toggle));
          return client.invalidateQueries({ queryKey: ['feed'] });
        });
    },
  });
}

export const useKudos = () =>
  usePostToggle(
    ({ id, on, reaction }) => services.feed.setKudos(id, on, reaction),
    (post, { on, reaction }) => ({
      ...post,
      reaction,
      hasKudos: on,
      kudosCount: post.kudosCount + Number(on) - Number(post.hasKudos),
    }),
  );
export const useSavePost = () =>
  usePostToggle(
    ({ id, on }) => services.feed.setSaved(id, on),
    (post, { on }) => ({ ...post, isSaved: on }),
  );

/** Puts back what an optimistic change replaced. */
const restore = (client: QueryClient, before: [QueryKey, unknown][] = []) =>
  before.forEach(([key, data]) => client.setQueryData(key, data));

/** Buttons in lists of people and communities answer at once, before the refresh arrives. */
function useListToggle<Item extends { id: string }>(
  key: string,
  save: (id: string, on: boolean) => Promise<void>,
  patch: (item: Item, on: boolean) => Item,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => save(id, on),
    onMutate: async ({ id, on }) => {
      await client.cancelQueries();
      const before = client.getQueriesData({ queryKey: [key] });
      client.setQueriesData<Item[]>({ queryKey: [key] }, (items) =>
        items?.map((item) => (item.id === id ? patch(item, on) : item)),
      );
      return before;
    },
    onError: (_error, _input, before) => restore(client, before),
    onSettled: () => client.invalidateQueries(),
  });
}

export const useFollow = () =>
  useListToggle<UserView>('suggestions', services.connection.setFollowing, (user, on) => ({
    ...user,
    isFollowing: on,
  }));
export function useSetMember() {
  const client = useQueryClient();
  const patch = (community: CommunityView, on: boolean): CommunityView => {
    if (community.isPrivate && community.role === null) return { ...community, isPending: on };
    const role = on ? 'member' : null;
    return { ...community, role, memberCount: community.memberCount + (on ? 1 : -1) };
  };
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => services.community.setMember(id, on),
    onMutate: async ({ id, on }) => {
      await client.cancelQueries();
      const before = [
        ...client.getQueriesData({ queryKey: ['communities'] }),
        ...client.getQueriesData({ queryKey: ['community', id] }),
      ];
      client.setQueriesData<CommunityView[]>({ queryKey: ['communities'] }, (items) =>
        items?.map((item) => (item.id === id ? patch(item, on) : item)),
      );
      client.setQueryData<CommunityView>(['community', id], (item) => item && patch(item, on));
      return before;
    },
    onError: (_error, _input, before) => restore(client, before),
    onSettled: () => client.invalidateQueries(),
  });
}

export const useHidePost = () => useAction(services.feed.hide);
export const useMuteUser = () =>
  useAction(({ userId, on }: { userId: string; on: boolean }) => services.feed.mute(userId, on));
export const useMuted = () => useQuery({ queryKey: ['muted'], queryFn: services.feed.muted });
/** Changes nothing but the history, so nothing else loads again. */
function useHistoryAction<Input>(action: (input: Input) => Promise<void>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: () => client.invalidateQueries({ queryKey: ['recent-searches'] }),
  });
}
export const useRememberSearch = () => useHistoryAction(services.search.remember);
export const useForgetSearch = () =>
  useHistoryAction((query: string | undefined) => services.search.forget(query));
/** Does not wait for the refresh, so the next comment can be written right away. */
export function useAddComment() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (c: { postId: string; text: string; replyToId?: string }) =>
      services.feed.addComment(c.postId, c.text, c.replyToId),
    onSuccess: () => {
      void client.invalidateQueries();
    },
  });
}
export function useLikeComment() {
  const client = useQueryClient();
  const show = ({ id, on }: { id: string; on: boolean }) =>
    client.setQueriesData<CommentView[]>({ queryKey: ['comments'] }, (comments) =>
      comments?.map((c) =>
        c.id === id ? { ...c, isLiked: on, likes: c.likes + Number(on) - Number(c.isLiked) } : c,
      ),
    );
  return useMutation({
    mutationFn: (c: { id: string; on: boolean }) => services.feed.setCommentLike(c.id, c.on),
    onMutate: async (like) => {
      await client.cancelQueries({ queryKey: ['comments'] });
      show(like);
    },
    onError: (_error, { id, on }) => show({ id, on: !on }),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: ['comments'] });
    },
  });
}
/** Runs at every story, so it only refreshes the row of stories. */
export function useMarkStorySeen() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: services.feed.markStorySeen,
    onSuccess: () => client.invalidateQueries({ queryKey: ['stories'] }),
  });
}
/** The answer to a story goes to the conversation with that person. */
export const useReplyToStory = () =>
  useAction(async ({ userId, text }: { userId: string; text: string }) =>
    services.message.send(await services.message.threadWith(userId), text),
  );
export const usePublishPost = () => useAction(services.feed.publish);
export const useAddStory = () => useAction(services.feed.addStory);
export const useRemoveStory = () => useAction(services.feed.removeStory);
export const useCreateActivity = () => useAction(services.activity.create);
/** Changes the event on its screen right away; the lists follow with the refresh. */
function useEventFlag(
  flag: 'isGoing' | 'isSaved',
  save: (id: string, on: boolean) => Promise<void>,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => save(id, on),
    onMutate: async ({ id, on }) => {
      // An answer on its way would bring the old value back.
      await client.cancelQueries({ queryKey: ['event', id] });
      client.setQueryData<EventView>(['event', id], (event) => event && { ...event, [flag]: on });
    },
    onError: (_, { id, on }) =>
      client.setQueryData<EventView>(['event', id], (event) => event && { ...event, [flag]: !on }),
    onSettled: () => client.invalidateQueries(),
  });
}
export const useSetGoing = () => useEventFlag('isGoing', services.event.setGoing);
export const useSaveEvent = () => useEventFlag('isSaved', services.event.setSaved);
export const useRegister = () =>
  useAction((e: { id: string; lotId: string }) => services.event.register(e.id, e.lotId));
export const useShareCheckIn = () => useAction(services.event.shareCheckIn);
export const useCreateEvent = () => useAction(services.event.create);
export const useCheckIn = () => useAction(services.event.checkIn);
export const useCreateCommunity = () => useAction(services.community.create);
export const useUpdateCommunity = () =>
  useAction((c: { id: string; input: CommunityInput }) => services.community.update(c.id, c.input));
export const useCreateChallenge = () => useAction(services.community.createChallenge);
export const useJoinChallenge = () =>
  useAction((c: { id: string; on: boolean }) => services.community.setChallengeJoined(c.id, c.on));
/** Asks to connect, or takes the request back. */
export const useConnect = () =>
  useListToggle<UserView>(
    'suggestions',
    (id, on) => (on ? services.connection.request(id) : services.connection.remove(id)),
    (user, on) => ({ ...user, connection: on ? 'sent' : 'none' }),
  );
export const useDisconnect = () => useAction(services.connection.remove);
export const useAnswerRequest = () =>
  useAction((r: { userId: string; accept: boolean }) =>
    services.connection.answer(r.userId, r.accept),
  );
interface Outgoing {
  threadId: string;
  text: string;
  attachment?: Message['attachment'];
}
/** Does not wait for the refresh, so the next message can be written right away. */
export function useSendMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ threadId, text, attachment }: Outgoing) =>
      services.message.send(threadId, text, attachment),
    onSuccess: () => {
      void client.invalidateQueries();
    },
  });
}
export function useReactToMessage() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (r: { threadId: string; id: string; reaction?: Reaction }) =>
      services.message.react(r.id, r.reaction),
    onMutate: ({ threadId, id, reaction }) =>
      client.setQueryData<MessageView[]>(['messages', threadId], (messages) =>
        messages?.map((m) => (m.id === id ? { ...m, reaction } : m)),
      ),
    onSettled: (_data, _error, { threadId }) =>
      client.invalidateQueries({ queryKey: ['messages', threadId] }),
  });
}
/** Id of the conversation with somebody, for the "Mensagem" buttons. */
export const useThreadWith = () => useMutation({ mutationFn: services.message.threadWith });
/** Keeps the app up to date with the answers that arrive. Used once, around the whole app. */
export function useIncomingMessages() {
  const client = useQueryClient();
  useEffect(
    () =>
      services.message.listen((event) => {
        if (event.type === 'typing') {
          useTyping.setState({ [event.threadId]: event.userId });
          return;
        }
        // The three dots stay until the message is there to take their place.
        void client.invalidateQueries().finally(() => {
          useTyping.setState({ [event.threadId]: undefined });
        });
      }),
    [client],
  );
}
export const useMarkThreadRead = () => useAction(services.message.markRead);
export const useMarkNotificationRead = () => useAction(services.notification.markRead);
export const useMarkAllNotificationsRead = () => useAction(services.notification.markAllRead);
export const useUpdateDay = () =>
  useAction(({ date, ...change }: { date: string; isDone?: boolean; locked?: boolean }) =>
    services.plan.updateDay(date, change),
  );
export const useApplyChange = () => useAction(services.coach.apply);
export const useUndoChange = () => useAction(services.coach.undo);
export const useClearCoach = () => useAction(services.coach.clear);
export const useSimulateRecovery = () => useAction(services.health.simulateRecovery);

/** Sends a message to the coach and follows what it is doing, for the "pensando…" line. */
export function useAskCoach() {
  const client = useQueryClient();
  const [steps, setSteps] = useState<string[] | null>(null);
  const ask = async (text: string) => {
    setSteps([]);
    try {
      await services.coach.send(text, (step) => {
        setSteps((before) => [...(before ?? []), step]);
        // The first step means the question is already saved.
        void client.invalidateQueries({ queryKey: ['coach'] });
      });
      await client.invalidateQueries({ queryKey: ['coach'] });
    } finally {
      setSteps(null);
    }
  };
  return { steps, ask };
}
export const useSetPro = () => useAction(services.pro.setPro);
export const useUpdateProfile = () => useAction(services.user.update);
export const useRecommend = () =>
  useAction((r: { userId: string; text: string }) => services.user.recommend(r.userId, r.text));
/** True when the subscription should open now: the first time only. */
export const useClaimPaywall = () => (trigger: PaywallTrigger) =>
  services.pro.claimPaywall(trigger);
export const useClaimDuePaywall = () => services.pro.claimDuePaywall;
export function useRestoreDemo() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: services.restoreDemo,
    onSuccess: () => {
      // It may come from another account: what is not on screen starts from nothing.
      client.removeQueries({ type: 'inactive' });
      return client.invalidateQueries();
    },
  });
}

/** Connects devices and follows each step of the import, for the animation. */
export function useConnectDevice() {
  const client = useQueryClient();
  const [progress, setProgress] = useState<Partial<Record<DeviceId, DeviceStatus>>>({});
  const connect = async (id: DeviceId) => {
    try {
      await services.health.connect(id, (status) => setProgress((p) => ({ ...p, [id]: status })));
      await client.invalidateQueries();
    } finally {
      setProgress((p) => ({ ...p, [id]: undefined }));
    }
  };
  return { progress, connect };
}
export const useDisconnectDevice = () => useAction(services.health.disconnect);
