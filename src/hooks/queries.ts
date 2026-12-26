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
import { useEffect, useRef, useState } from 'react';

import {
  services,
  type ActivityView,
  type CommentView,
  type CommunityView,
  type EventFilter,
  type EventView,
  type MessageView,
  type NotificationView,
  type ReportReason,
  type ReportTarget,
  type Page,
  type PeopleFilter,
  type PostView,
  type UserView,
  type CheckInProof,
} from '@/services';
import type { PaywallTrigger } from '@/config/pro';
import type { Period } from '@/lib/insights';
import type { DeviceStatus } from '@/store/plan';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { useTyping } from '@/store/typing';
import type {
  CityId,
  CommunityInput,
  DeviceId,
  Message,
  NewActivity,
  Reaction,
  SportId,
} from '@/types/models';

/* Long lists come in pages. Screens get them as one list, and ask for more at the end. */

type Pages<Item> = InfiniteData<Page<Item>, string>;
const inOrder = <Item>({ pages }: Pages<Item>) => pages.flatMap((page) => page.items);

const pages = <Item>(queryKey: QueryKey, load: (cursor?: string) => Promise<Page<Item>>) => ({
  queryKey,
  queryFn: ({ pageParam }: { pageParam: string }) => load(pageParam || undefined),
  initialPageParam: '',
  getNextPageParam: (page: Page<Item>) => page.nextCursor,
});

/** Changes items on screen, whatever the page they are in. */
const patchPages = <Item>(client: QueryClient, queryKey: QueryKey, patch: (item: Item) => Item) =>
  client.setQueriesData<Pages<Item>>(
    { queryKey },
    (data) =>
      data && {
        ...data,
        pages: data.pages.map((page) => ({ ...page, items: page.items.map(patch) })),
      },
  );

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

export function useFeed(tab: 'forYou' | 'following') {
  const feed = useInfiniteQuery(pages(['feed', tab], (cursor) => services.feed.list(tab, cursor)));
  const { data, hasNextPage, isFetching, isError, fetchNextPage } = feed;
  // A page may come empty, when all of it was hidden from me. The list would never ask for the next.
  const isEmpty = data?.pages.at(-1)?.items.length === 0;
  useEffect(() => {
    if (isEmpty && hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isEmpty, isError, isFetching]);
  return feed;
}
/** Pull to refresh: goes back to the first page instead of loading every page again. */
export function useRefreshHome() {
  const client = useQueryClient();
  return () => {
    client.setQueriesData<Pages<PostView>>(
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
  useInfiniteQuery({
    ...pages(['comments', postId], (cursor) => services.feed.comments(postId, cursor)),
    select: inOrder<CommentView>,
  });
export const useStories = () => useQuery({ queryKey: ['stories'], queryFn: services.feed.stories });

export const useActivities = (userId: string) =>
  useQuery({ queryKey: ['activities', userId], queryFn: () => services.activity.byUser(userId) });
export const useActivity = (id: string) =>
  useQuery({ queryKey: ['activity', id], queryFn: () => services.activity.byId(id) });

export const useEvents = (filter: EventFilter = {}) =>
  useInfiniteQuery({
    ...pages(['events', filter], (cursor) => services.event.list(filter, cursor)),
    select: inOrder<EventView>,
  });
/** `isPaying`: came back from the payment page. Looks again until the answer arrives. */
export const useEvent = (id = '', isPaying = false) =>
  useQuery({
    queryKey: ['event', id],
    queryFn: () => services.event.byId(id),
    enabled: id !== '',
    refetchInterval: ({ state }) => {
      const order = state.data?.order?.state;
      const isWaiting =
        order === 'processing' || order === 'refunding' || (isPaying && order === 'reserved');
      return isWaiting && state.dataUpdateCount < 200 ? 4000 : false;
    },
  });
export const useSelling = () =>
  useQuery({ queryKey: ['selling'], queryFn: services.event.selling });
export const useStartSelling = () => useAction(services.event.startSelling);
export const useRefund = () => useAction(services.event.refund);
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
  useInfiniteQuery({
    ...pages(['suggestions', filter], (cursor) => services.connection.suggestions(filter, cursor)),
    select: inOrder<UserView>,
  });
export const useRequests = () =>
  useQuery({ queryKey: ['requests'], queryFn: services.connection.requests });
export const useNetwork = () =>
  useQuery({ queryKey: ['network'], queryFn: services.connection.network });

export const useThreads = () =>
  useQuery({ queryKey: ['threads'], queryFn: services.message.threads });
export const useThread = (id: string) =>
  useQuery({ queryKey: ['thread', id], queryFn: () => services.message.thread(id) });
/** The next page is the one before in time. */
const oldestFirst = ({ pages: loaded }: Pages<MessageView>) =>
  [...loaded].reverse().flatMap((page) => page.items);
export const useMessages = (threadId: string) =>
  useInfiniteQuery({
    ...pages(['messages', threadId], (cursor) => services.message.messages(threadId, cursor)),
    select: oldestFirst,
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
export const useCoachConsent = () =>
  useQuery({ queryKey: ['coach-consent'], queryFn: services.coach.hasConsent });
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
  return useInfiniteQuery({
    ...pages(['notifications'], (cursor) => services.notification.list(cursor)),
    select: (data: Pages<NotificationView>) => inOrder(data).filter(({ kind }) => !silenced[kind]),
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

const NEWS_WAIT_MS = 2000;
function useAction<Input, Output>(action: (input: Input) => Promise<Output>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: action,
    // Waits for the news, so the screen does not blink back, but not for a slow network.
    onSuccess: () =>
      Promise.race([
        client.invalidateQueries(),
        new Promise<void>((resolve) => setTimeout(resolve, NEWS_WAIT_MS)),
      ]),
  });
}

/** Changes a post in every list that shows it, before the refresh arrives. */
function patchPost(client: QueryClient, id: string, patch: (post: PostView) => PostView) {
  const apply = (post: PostView) => (post.id === id ? patch(post) : post);
  patchPages(client, ['feed'], apply);
  ['userPosts', 'communityPosts', 'savedPosts'].forEach((key) =>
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

/** Buttons in lists of people answer at once, before the refresh arrives. */
function useSuggestionToggle(
  save: (id: string, on: boolean) => Promise<void>,
  patch: (item: UserView, on: boolean) => UserView,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => save(id, on),
    onMutate: async ({ id, on }) => {
      await client.cancelQueries();
      const before = client.getQueriesData({ queryKey: ['suggestions'] });
      patchPages<UserView>(client, ['suggestions'], (item) =>
        item.id === id ? patch(item, on) : item,
      );
      return before;
    },
    onError: (_error, _input, before) => restore(client, before),
    onSettled: () => client.invalidateQueries(),
  });
}

export const useFollow = () =>
  useSuggestionToggle(services.connection.setFollowing, (user, on) => ({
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
    patchPages<CommentView>(client, ['comments'], (c) =>
      c.id === id ? { ...c, isLiked: on, likes: c.likes + Number(on) - Number(c.isLiked) } : c,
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
export const useCreateActivity = () =>
  useAction(({ input, route }: { input: NewActivity; route?: number[][] }) =>
    services.activity.create(input, route),
  );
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
export const useCheckIn = () =>
  useAction(({ id, proof }: { id: string; proof?: CheckInProof }) =>
    services.event.checkIn(id, proof),
  );
export const useCreateCommunity = () => useAction(services.community.create);
export const useUpdateCommunity = () =>
  useAction((c: { id: string; input: CommunityInput }) => services.community.update(c.id, c.input));
export const useCreateChallenge = () => useAction(services.community.createChallenge);
export const useJoinChallenge = () =>
  useAction((c: { id: string; on: boolean }) => services.community.setChallengeJoined(c.id, c.on));
/** Asks to connect, or takes the request back. */
export const useConnect = () =>
  useSuggestionToggle(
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
      patchPages<MessageView>(client, ['messages', threadId], (m) =>
        m.id === id ? { ...m, reaction } : m,
      ),
    onSettled: (_data, _error, { threadId }) =>
      client.invalidateQueries({ queryKey: ['messages', threadId] }),
  });
}
/** Id of the conversation with somebody, for the "Mensagem" buttons. */
export const useThreadWith = () => useMutation({ mutationFn: services.message.threadWith });
const quiet = new Map<string, ReturnType<typeof setTimeout>>();
/** Keeps the app up to date with the answers that arrive. Used once, around the whole app. */
export function useIncomingMessages() {
  const client = useQueryClient();
  useEffect(
    () =>
      services.message.listen((event) => {
        if (event.type === 'typing') {
          useTyping.setState({ [event.threadId]: event.userId });
          // Who stops without sending does not tell; the demo always sends.
          if (useSession.getState().isReal) {
            clearTimeout(quiet.get(event.threadId));
            quiet.set(
              event.threadId,
              setTimeout(() => useTyping.setState({ [event.threadId]: undefined }), 6000),
            );
          }
          return;
        }
        if (event.type === 'back') {
          void client.invalidateQueries();
          return;
        }
        if (event.type === 'news') {
          // A notice may be about a request, an answer or a place that opened.
          for (const key of [
            'notifications',
            'requests',
            'network',
            'user',
            'event',
            'community',
          ]) {
            void client.invalidateQueries({ queryKey: [key] });
          }
          return;
        }
        // The three dots stay until the message is there to take their place.
        void Promise.all(
          [['threads'], ['thread', event.threadId], ['messages', event.threadId]].map((queryKey) =>
            client.invalidateQueries({ queryKey }),
          ),
        ).finally(() => useTyping.setState({ [event.threadId]: undefined }));
      }),
    [client],
  );
}
const TELL_EVERY_MS = 3000;
/** Tells the other side that I am writing, without telling it at each letter. */
export function useTellTyping() {
  const last = useRef(0);
  return (threadId: string) => {
    if (Date.now() - last.current < TELL_EVERY_MS) return;
    last.current = Date.now();
    services.message.typing(threadId);
  };
}
export const useDeleteMessage = () => useAction(services.message.remove);
export const useAnswerMessageRequest = () =>
  useAction(({ threadId, accept }: { threadId: string; accept: boolean }) =>
    services.message.answerRequest(threadId, accept),
  );

/* Safety and moderation */

export const useReport = () =>
  useAction((input: { target: ReportTarget; id: string; reason: ReportReason; details?: string }) =>
    services.safety.report(input.target, input.id, input.reason, input.details),
  );
export const useBlock = () => useAction(services.safety.block);
export const useUnblock = () => useAction(services.safety.unblock);
export const useBlocked = () =>
  useQuery({ queryKey: ['blocked'], queryFn: services.safety.blocked });

export const useDecisions = () =>
  useQuery({ queryKey: ['decisions'], queryFn: services.safety.decisions });
export const useAppeal = () =>
  useAction(({ id, text }: { id: string; text: string }) => services.safety.appeal(id, text));

export const useTeamFactor = (isStaff: boolean) =>
  useQuery({ queryKey: ['team', 'factor'], queryFn: services.team.factor, enabled: isStaff });
export const useStartFactor = () => useMutation({ mutationFn: services.team.startFactor });
export const useConfirmFactor = () =>
  useAction(({ code, id }: { code: string; id?: string }) => services.team.confirmFactor(code, id));
export const useReported = () =>
  useQuery({ queryKey: ['team', 'queue'], queryFn: services.team.queue });
export const useDecide = () => useAction(services.team.decide);
export const useAppeals = () =>
  useQuery({ queryKey: ['team', 'appeals'], queryFn: services.team.appeals });
export const useAnswerAppeal = () =>
  useAction((a: { id: string; accept: boolean; answer?: string }) =>
    services.team.answerAppeal(a.id, a.accept, a.answer),
  );
export const useTeamLog = () => useQuery({ queryKey: ['team', 'log'], queryFn: services.team.log });
export const useAppErrors = () =>
  useQuery({ queryKey: ['team', 'errors'], queryFn: services.team.errors });
export const useSaveNews = () => useAction(services.team.saveNews);
export const useRemoveNews = () => useAction(services.team.removeNews);

export const useSavedPosts = () =>
  useQuery({ queryKey: ['savedPosts'], queryFn: services.feed.saved });
export const useEditPost = () =>
  useAction(({ id, text }: { id: string; text: string }) => services.feed.edit(id, text));
export const useDeletePost = () => useAction(services.feed.remove);
export const useDeleteComment = () => useAction(services.feed.removeComment);
export const useDeleteActivity = () => useAction(services.activity.remove);
export const useShareRoute = () =>
  useAction(({ id, on }: { id: string; on: boolean }) => services.activity.setRouteShared(id, on));
export const useCancelEvent = () => useAction(services.event.cancel);
/** The code of the door. A new one before the old one stops working. */
export const useCheckInCode = (eventId: string) =>
  useQuery({
    queryKey: ['checkInCode', eventId],
    queryFn: () => services.event.checkInCode(eventId),
    refetchInterval: 20_000,
    staleTime: 0,
  });
export const usePendingMembers = (communityId: string, canSee: boolean) =>
  useQuery({
    queryKey: ['pendingMembers', communityId],
    queryFn: () => services.community.pending(communityId),
    enabled: canSee,
  });
export const useAnswerMember = () =>
  useAction((input: { id: string; person: string; accept: boolean }) =>
    services.community.answerMember(input.id, input.person, input.accept),
  );
export const useSetModerator = () =>
  useAction((input: { id: string; person: string; on: boolean }) =>
    services.community.setModerator(input.id, input.person, input.on),
  );

export function useMarkThreadRead() {
  const client = useQueryClient();
  // It happens at each message that arrives: only the lists with the count change.
  return useMutation({
    mutationFn: services.message.markRead,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['threads'] });
      void client.invalidateQueries({ queryKey: ['thread'] });
    },
  });
}
export const useMarkNotificationRead = () => useAction(services.notification.markRead);
export const useMarkAllNotificationsRead = () => useAction(services.notification.markAllRead);
export const useUpdateDay = () =>
  useAction(({ date, ...change }: { date: string; isDone?: boolean; locked?: boolean }) =>
    services.plan.updateDay(date, change),
  );
export const useApplyChange = () => useAction(services.coach.apply);
export const useUndoChange = () => useAction(services.coach.undo);
export const useSetCoachConsent = () => useAction(services.coach.setConsent);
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
export const useProOffer = () => useQuery({ queryKey: ['pro-offer'], queryFn: services.pro.offer });
export const useSubscription = () =>
  useQuery({ queryKey: ['subscription'], queryFn: services.pro.subscription });
export const useProCheckout = () => useMutation({ mutationFn: services.pro.checkout });
export const useProManage = () => useMutation({ mutationFn: services.pro.manage });
export const useProRestore = () => useAction(services.pro.restore);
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
export const useFinishDevice = () =>
  useAction((link: { code: string; state: string }) =>
    services.health.finishConnect(link.code, link.state),
  );
export const useDisconnectDevice = () => useAction(services.health.disconnect);
