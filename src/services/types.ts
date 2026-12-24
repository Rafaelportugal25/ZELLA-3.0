import type { PlanAdvice } from '@/ai';
import type { PaywallTrigger } from '@/config/pro';
import type { Band } from '@/lib/day';
import type { AdvancedInsights, Insights, Period } from '@/lib/insights';
import type { RankedCommunity, TierProgress } from '@/lib/scoring';
import type { CoachMessage, DeviceStatus } from '@/store/plan';
import type { ConnectionStatus } from '@/store/social';
import type {
  Activity,
  Challenge,
  CityId,
  Comment,
  Community,
  CommunityInput,
  DeviceId,
  HealthDay,
  Level,
  Message,
  NewActivity,
  NewChallenge,
  NewEvent,
  NewPost,
  NewStoryFrame,
  News,
  Notification,
  PlanDay,
  PlannedWorkout,
  Post,
  Reaction,
  SportEvent,
  SportId,
  Story,
  Thread,
  User,
  XpEntry,
} from '@/types/models';

/* What screens receive: the stored model plus what depends on who is looking. */

export type UserView = User & {
  isMe: boolean;
  connection: ConnectionStatus;
  isFollowing: boolean;
  mutualCount: number;
  tier: TierProgress;
};
export type PostView = Post & {
  author: User;
  isMine: boolean;
  hasKudos: boolean;
  reaction?: Reaction;
  isSaved: boolean;
  commentCount: number;
  activity?: Activity;
  event?: SportEvent;
  news?: News;
  community?: Community;
  /** Who was at the event of a check-in. */
  companions?: User[];
};
export type ActivityView = Activity & {
  author: User;
  /** Missing when the workout was never posted. */
  post?: PostView;
  /** Known people who gave kudos. The post has the full count. */
  isMine: boolean;
  kudosFrom: User[];
  /** My last workout of the same sport, to compare. */
  previous?: Activity;
};
/** One item of the Pulse ticker. `isGood` colors the change, whatever its direction. */
export interface Quote {
  id: string;
  label: string;
  value: string;
  change?: { text: string; direction: 'up' | 'down'; isGood: boolean };
}
export interface WeekTotals {
  km: number;
  hours: number;
  workouts: number;
}
export interface PulseView {
  quotes: Quote[];
  sellingOut: EventView[];
  trends: { sport: SportId; change: number }[];
  /** Last 7 days against the 7 before. */
  week: WeekTotals;
  previousWeek: WeekTotals;
  news: News[];
}
export type CommentView = Comment & { author: User; isLiked: boolean };
export type StoryView = Story & { author: User; isMine: boolean };
export type EventView = SportEvent & {
  isGoing: boolean;
  isSaved: boolean;
  registeredLotId: string | null;
  checkedInAt: string | null;
  /** The check-in is already in the feed. */
  isCheckInShared: boolean;
  connectionsGoing: User[];
  organizer: Community;
};
export type CommunityView = Community & {
  role: 'founder' | 'moderator' | 'member' | null;
  /** Asked to join a private community. */
  isPending: boolean;
  /** People with a profile in the app. */
  people: User[];
} & Pick<RankedCommunity, 'position' | 'change' | 'pointsPerMember'>;
export type ChallengeView = Challenge & {
  community: Community;
  joined: boolean;
  myProgress: number;
  /** I reached the goal. */
  isDone: boolean;
  /** I already published the achievement of this edition. */
  isShared: boolean;
  /** The deadline has passed. */
  isOver: boolean;
  ranking: { user: User; value: number }[];
};
export type ThreadInfo = Thread & {
  title: string;
  /** Everyone but me. */
  members: User[];
};
export type ThreadView = ThreadInfo & {
  lastMessage: Message;
};
export type MessageView = Message & {
  author: User;
  isMine: boolean;
  /** Mine: the other side has already opened the conversation. */
  isSeen: boolean;
  reaction?: Reaction;
  /** What was shared. All absent when it is gone. */
  activity?: Activity;
  event?: SportEvent;
  post?: PostView;
  community?: Community;
};
/** Something that happens in a conversation without being asked for. */
export type ChatEvent =
  { type: 'typing'; threadId: string; userId: string } | { type: 'message'; threadId: string };
export type NotificationView = Notification & { actor?: UserView };

export interface Page<T> {
  items: T[];
  nextCursor: number | null;
}
export interface PeopleFilter {
  sport?: SportId;
  level?: Level;
  city?: CityId;
}
export interface EventFilter {
  city?: CityId;
  sport?: SportId;
  freeOnly?: boolean;
  connectionsOnly?: boolean;
}

export interface SignInResult {
  isDemo: boolean;
  onboarded: boolean;
}
export interface AuthService {
  signInAsDemo(): Promise<void>;
  /** Opens the account created on this device. Without one, any e-mail opens the demo. */
  signIn(email: string, password: string): Promise<SignInResult>;
  signInWithProvider(provider: 'apple' | 'google'): Promise<SignInResult>;
  signUp(input: { name: string; email: string; password: string }): Promise<void>;
  signOut(): Promise<void>;
  completeOnboarding(): Promise<void>;
}
export interface UserService {
  me(): Promise<UserView>;
  byId(id: string): Promise<UserView>;
  update(changes: Partial<User>): Promise<void>;
  /** Consecutive training days. */
  streak(): Promise<number>;
  xpHistory(): Promise<XpEntry[]>;
  /** Writes about a connection, or changes what was written. An empty text takes it back. */
  recommend(userId: string, text: string): Promise<void>;
}

/** Moments the app can see for itself. The other one is a tap. */
export type DueTrigger = Exclude<PaywallTrigger, 'pro_feature'>;

export interface InsightsService {
  summary(period: Period): Promise<Insights>;
  /** Only for Pro. */
  advanced(): Promise<AdvancedInsights>;
}
export interface FeedService {
  list(tab: 'forYou' | 'following', cursor: number): Promise<Page<PostView>>;
  byId(id: string): Promise<PostView>;
  byAuthor(userId: string): Promise<PostView[]>;
  setKudos(postId: string, on: boolean, reaction?: Reaction): Promise<void>;
  setSaved(postId: string, on: boolean): Promise<void>;
  hide(postId: string): Promise<void>;
  /** Keeps a person out of the feed and the stories. */
  mute(userId: string, on: boolean): Promise<void>;
  muted(): Promise<User[]>;
  publish(input: NewPost): Promise<Post>;
  comments(postId: string): Promise<CommentView[]>;
  addComment(postId: string, text: string, replyToId?: string): Promise<void>;
  setCommentLike(commentId: string, on: boolean): Promise<void>;
  /** Mine comes first, then the ones not seen yet. */
  stories(): Promise<StoryView[]>;
  addStory(input: NewStoryFrame): Promise<void>;
  removeStory(frameId: string): Promise<void>;
  markStorySeen(userId: string): Promise<void>;
}
export interface ActivityService {
  byUser(userId: string): Promise<Activity[]>;
  byId(id: string): Promise<ActivityView>;
  /** Saves the workout and, unless private, its post. Adds XP; community points follow from it. */
  /** `communities`: how many of them just gained points. `completed`: challenges just finished. */
  create(
    input: NewActivity,
  ): Promise<{ activity: Activity; post: Post | null; communities: number; completed: string[] }>;
}
export interface EventService {
  list(filter?: EventFilter): Promise<EventView[]>;
  byId(id: string): Promise<EventView>;
  agenda(): Promise<EventView[]>;
  setGoing(id: string, on: boolean): Promise<void>;
  setSaved(id: string, on: boolean): Promise<void>;
  /** Everyone who goes and has a profile here; connections first. */
  people(id: string): Promise<User[]>;
  /** Simulated: nothing is charged. Also confirms the presence. */
  register(id: string, lotId: string): Promise<void>;
  /** Only on the day of the event. `communities`: how many of them gained points. */
  checkIn(id: string): Promise<{ communities: number }>;
  /** Puts the check-in in the feed, once. */
  shareCheckIn(id: string): Promise<void>;
  /** Only for the founder of the community. */
  create(input: NewEvent): Promise<SportEvent>;
}
export interface CommunityService {
  list(filter?: { city?: CityId; sport?: SportId; mine?: boolean }): Promise<CommunityView[]>;
  byId(id: string): Promise<CommunityView>;
  members(id: string): Promise<User[]>;
  ranking(city: CityId): Promise<RankedCommunity[]>;
  /** Points of each member in the last 30 days, best first. */
  leaderboard(id: string): Promise<{ user: User; points: number }[]>;
  /** What members posted about the sports of the community, newest first. */
  posts(id: string): Promise<PostView[]>;
  /** In a private community, asks to join. */
  setMember(id: string, on: boolean): Promise<void>;
  create(input: CommunityInput): Promise<Community>;
  /** Only for the founder. */
  update(id: string, input: CommunityInput): Promise<void>;
  challenges(communityId?: string): Promise<ChallengeView[]>;
  challengeById(id: string): Promise<ChallengeView>;
  /** Joining also joins the community. `completed`: past workouts were already enough. */
  setChallengeJoined(id: string, on: boolean): Promise<{ completed: boolean }>;
  /** Only for the founder of the community. */
  createChallenge(input: NewChallenge): Promise<Challenge>;
}
export interface ConnectionService {
  suggestions(filter?: PeopleFilter): Promise<UserView[]>;
  requests(): Promise<UserView[]>;
  network(): Promise<UserView[]>;
  request(userId: string): Promise<void>;
  /** Takes back a request, or ends a connection. */
  remove(userId: string): Promise<void>;
  answer(userId: string, accept: boolean): Promise<void>;
  setFollowing(userId: string, on: boolean): Promise<void>;
}
export interface MessageService {
  threads(): Promise<ThreadView[]>;
  /** Works for a 1:1 conversation that is still empty too. */
  thread(threadId: string): Promise<ThreadInfo>;
  messages(threadId: string): Promise<MessageView[]>;
  send(threadId: string, text: string, attachment?: Message['attachment']): Promise<void>;
  /** Undefined takes the reaction away. */
  react(messageId: string, reaction: Reaction | undefined): Promise<void>;
  /** Tells about messages that arrive. Returns how to stop. */
  listen(onEvent: (event: ChatEvent) => void): () => void;
  markRead(threadId: string): Promise<void>;
  /** Id of the 1:1 thread with this person, which may still be empty. */
  threadWith(userId: string): Promise<string>;
}
export interface PlanOverview {
  today: PlanDay;
  /** The race ahead. Without `eventId` it is only a date. */
  race?: { name?: string; eventId?: string; date: string; sport: SportId; daysLeft: number };
  advice: PlanAdvice;
  /** Today's session in each recovery band. Null on rest days. */
  bands: Record<Band, PlannedWorkout> | null;
}
export interface PlanService {
  /** Monday to Sunday of this week. */
  week(): Promise<PlanDay[]>;
  days(from: string, count: number): Promise<PlanDay[]>;
  overview(): Promise<PlanOverview>;
  /** Marks a day as done or locks it, so nothing else changes it. */
  updateDay(date: string, change: { isDone?: boolean; locked?: boolean }): Promise<void>;
}
/**
 * `applied`: the last change, which can be undone. `kept`: applied, with a newer one on top.
 * `expired`: there is a newer version, or the day has passed.
 */
export type ChangeStatus = 'pending' | 'applied' | 'kept' | 'undone' | 'expired';
export type CoachMessageView = CoachMessage & { status: ChangeStatus | undefined };
export interface CoachService {
  /** Oldest first. */
  messages(): Promise<CoachMessageView[]>;
  /** Answers with text and, when there is one, a new version of the plan. Reports each step. */
  send(text: string, onStep: (step: string) => void): Promise<void>;
  apply(messageId: string): Promise<void>;
  undo(messageId: string): Promise<void>;
  clear(): Promise<void>;
}
export interface HealthService {
  /** `lastSync` is null for a device that is not connected. */
  devices(): Promise<{ id: DeviceId; status: DeviceStatus; lastSync: string | null }[]>;
  /** Reports each step, so the screen can animate it. */
  connect(id: DeviceId, onStatus: (status: DeviceStatus) => void): Promise<void>;
  disconnect(id: DeviceId): Promise<void>;
  /** Oldest first. Empty when no device is connected. */
  /** Workouts on the watch that are not in the profile yet. Null when no device is connected. */
  workouts(): Promise<NewActivity[] | null>;
  history(days: number): Promise<HealthDay[]>;
  /** Only for the demo: pretends today's recovery is another one. Null goes back. */
  simulateRecovery(value: number | null): Promise<void>;
}
export interface ProService {
  isPro(): Promise<boolean>;
  setPro(on: boolean): Promise<void>;
  /** True the first time only; remembers that the trigger was used. */
  claimPaywall(trigger: PaywallTrigger): Promise<boolean>;
  /** The first of these moments that the person already lived in the app and has not used yet. */
  claimDuePaywall(triggers: readonly DueTrigger[]): Promise<DueTrigger | null>;
}
export interface NotificationService {
  list(): Promise<NotificationView[]>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
}
export interface SearchService {
  search(query: string): Promise<{
    people: UserView[];
    communities: CommunityView[];
    events: EventView[];
    posts: PostView[];
  }>;
  /** What the person looked for, newest first. */
  recent(): Promise<string[]>;
  remember(query: string): Promise<void>;
  /** Without a query, forgets all of them. */
  forget(query?: string): Promise<void>;
}
export interface NewsService {
  pulse(): Promise<PulseView>;
  list(): Promise<News[]>;
  byId(id: string): Promise<News>;
}

export interface Services {
  auth: AuthService;
  user: UserService;
  insights: InsightsService;
  feed: FeedService;
  activity: ActivityService;
  event: EventService;
  community: CommunityService;
  connection: ConnectionService;
  message: MessageService;
  plan: PlanService;
  coach: CoachService;
  health: HealthService;
  pro: ProService;
  notification: NotificationService;
  search: SearchService;
  news: NewsService;
  /** Back to the initial state of the demo (APP.md, 7.2). */
  restoreDemo(): Promise<void>;
}
