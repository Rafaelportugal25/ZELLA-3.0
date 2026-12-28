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
  /** Works in the moderation of ZELLA. Only about the person who is in. */
  isStaff?: boolean;
};
export type PostView = Post & {
  author: User;
  isMine: boolean;
  hasKudos: boolean;
  reaction?: Reaction;
  isSaved: boolean;
  commentCount: number;
  /** Hidden from the others while a moderator looks at it. */
  isUnderReview?: boolean;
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
  /** What the GPS recorded, as [lat, lng]. Without the ends for everyone else. */
  /** Latitude, longitude and, for the owner, the seconds. */
  route?: number[][];
  /** Only for the owner. */
  isRouteShared?: boolean;
};
/** One item of the Pulse ticker. `isGood` colors the change, whatever its direction. */
export interface Quote {
  id: string;
  label: string;
  value: string;
  change?: { text: string; direction: 'up' | 'down'; isGood: boolean };
}
export interface WeekTotals {
  steps: number;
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
export type CommentView = Comment & { author: User; isLiked: boolean; isMine: boolean };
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
  /** Founder or moderator of the community that organizes. */
  canManage: boolean;
  /** The registration of the person in a paid event. */
  order?: EventOrder;
};
export interface EventOrder {
  state: 'reserved' | 'processing' | 'paid' | 'refunding' | 'refunded' | 'failed' | 'disputed';
  /** Reais. */
  price: number;
  canRefund: boolean;
}
export type CommunityView = Community & {
  role: 'founder' | 'moderator' | 'member' | null;
  /** Asked to join a private community. */
  isPending: boolean;
  /** People with a profile in the app. */
  people: User[];
  /** Requests waiting for an answer. Zero for who does not decide. */
  pendingCount: number;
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
  /** Somebody I have no connection with wrote first. */
  isRequest?: boolean;
};
export type ThreadView = ThreadInfo & {
  lastMessage: Message;
};
export type MessageView = Message & {
  author: User;
  isMine: boolean;
  /** Mine: the other side has already opened the conversation. */
  isSeen: boolean;
  /** Mine. */
  reaction?: Reaction;
  /** From the others. */
  reactions?: Reaction[];
  /** What was shared. All absent when it is gone. */
  activity?: Activity;
  event?: SportEvent;
  post?: PostView;
  community?: Community;
};
/** Something that happens in a conversation without being asked for. */
export type ChatEvent =
  | { type: 'typing'; threadId: string; userId: string }
  | { type: 'message'; threadId: string }
  /** Something else that is mine changed: a request, a kudos, a read message. */
  | { type: 'news' }
  /** The connection is back. Anything may have happened meanwhile. */
  | { type: 'back' };
export type NotificationView = Notification & { actor?: UserView };

/** `nextCursor` means nothing outside the service that made it. */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
export interface PeopleFilter {
  sport?: SportId;
  level?: Level;
  city?: CityId;
}
export interface EventFilter {
  communityId?: string;
  city?: CityId;
  sport?: SportId;
  freeOnly?: boolean;
  connectionsOnly?: boolean;
}

export interface SignInResult {
  isDemo: boolean;
  onboarded: boolean;
}
export type AuthProvider = 'apple' | 'google';
/** What a link of an e-mail did. `recovery`: the person can now choose another password. */
export type LinkResult =
  | 'signed_in'
  | 'recovery'
  | 'confirmed'
  /** One of the two addresses confirmed the change: the link of the other one is missing. */
  | 'email_half'
  | 'email_changed';
export interface SignUpInput {
  name: string;
  email: string;
  password: string;
  /** yyyy-mm-dd */
  birthDate: string;
  captcha?: string;
}
export interface AuthService {
  signInAsDemo(): Promise<void>;
  /** In the phone: opens the account created on it. Without one, any e-mail opens the demo. */
  signIn(email: string, password: string, captcha?: string): Promise<SignInResult>;
  /** Null when the browser left for the page of the provider. */
  signInWithProvider(provider: AuthProvider): Promise<SignInResult | null>;
  /** `confirm`: the account opens after the link of the e-mail. */
  signUp(input: SignUpInput): Promise<{ next: 'onboarding' | 'confirm' }>;
  resendConfirmation(email: string, captcha?: string): Promise<void>;
  /** Never tells whether the e-mail has an account. */
  requestPasswordReset(email: string, captcha?: string): Promise<void>;
  /** `current` is not needed after a recovery link. `code`: of the second factor, if there is one. */
  changePassword(
    password: string,
    current?: string,
    captcha?: string,
    code?: string,
  ): Promise<void>;
  /** The address only changes after the links sent to the old one and to the new one. */
  changeEmail(email: string, current: string, captcha?: string, code?: string): Promise<void>;
  /** Finishes what an e-mail or a provider started. */
  openLink(url: string): Promise<LinkResult>;
  signOut(everywhere?: boolean): Promise<void>;
  /** Who came through Apple or Google tells it once. */
  setBirthDate(birthDate: string): Promise<void>;
  completeOnboarding(): Promise<void>;
  /** `setup`: no second factor yet. `code`: has one, and this session did not use it. */
  factor(): Promise<'ready' | 'code' | 'setup'>;
  /** What the authenticator app needs. */
  startFactor(): Promise<{ id: string; uri: string; secret: string }>;
  /** Without an id, answers with the factor that the account already has. */
  confirmFactor(code: string, id?: string): Promise<void>;
  /** Asks for the code once more: an open phone is not enough. */
  dropFactor(code: string): Promise<void>;
  /** Everything the app knows about the person, as text in JSON. */
  exportData(password: string): Promise<string>;
  /** Erases the account and its files. Not reversible. */
  deleteAccount(password: string): Promise<void>;
  /** Follows a session that ends or is renewed elsewhere. Returns how to stop. */
  observe(onEnd: () => void): () => void;
}
export interface Prefs {
  theme: 'dark' | 'light' | 'system';
  units: 'km' | 'mi';
  silenced: Partial<Record<Notification['kind'], boolean>>;
  /** The words of a message may appear on the locked screen. */
  showMessageText: boolean;
}
/** All that a person may change in the profile. XP, streak, Pro and roles are of the server alone. */
export type ProfileChanges = Partial<
  Pick<
    User,
    | 'name'
    | 'headline'
    | 'bio'
    | 'city'
    | 'neighborhood'
    | 'sports'
    | 'level'
    | 'times'
    | 'schedule'
    | 'photo'
    | 'cover'
    | 'links'
    | 'pinned'
    | 'goal'
    | 'visibility'
    | 'records'
    | 'resume'
  >
>;
export interface UserService {
  /** Choices that follow the account. */
  prefs(): Promise<Prefs>;
  /** Tells that a screen broke. The server drops names, numbers and addresses from it. */
  reportError(screen: string, message: string): Promise<void>;
  setPrefs(prefs: Prefs): Promise<void>;
  me(): Promise<UserView>;
  byId(id: string): Promise<UserView>;
  update(changes: ProfileChanges): Promise<void>;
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
  list(tab: 'forYou' | 'following', cursor?: string): Promise<Page<PostView>>;
  byId(id: string): Promise<PostView>;
  byAuthor(userId: string): Promise<PostView[]>;
  setKudos(postId: string, on: boolean, reaction?: Reaction): Promise<void>;
  setSaved(postId: string, on: boolean): Promise<void>;
  hide(postId: string): Promise<void>;
  /** Keeps a person out of the feed and the stories. */
  mute(userId: string, on: boolean): Promise<void>;
  muted(): Promise<User[]>;
  saved(): Promise<PostView[]>;
  publish(input: NewPost): Promise<Post>;
  edit(postId: string, text: string): Promise<void>;
  remove(postId: string): Promise<void>;
  /** Oldest first. */
  comments(postId: string, cursor?: string): Promise<Page<CommentView>>;
  addComment(postId: string, text: string, replyToId?: string): Promise<void>;
  removeComment(commentId: string): Promise<void>;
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
    route?: number[][],
  ): Promise<{
    activity: Activity;
    post: Post | null;
    communities: number;
    completed: string[];
    /** What it was worth: short workouts and the third of a day give none. */
    xp: number;
  }>;
  remove(id: string): Promise<void>;
  setRouteShared(id: string, on: boolean): Promise<void>;
  /** No route shows the surroundings of this place to the others. */
  hidePlace(place: { lat: number; lng: number }): Promise<void>;
}
/** What proves the presence: the code on the screen of the organizer, and the place. */
export type PhotoBucket = 'avatars' | 'covers' | 'posts' | 'stories';
export interface PhotoLink {
  large: string;
  /** 480 px. */
  small: string;
  expiresAt: number;
}
export interface PhotoService {
  /** Sends a picture of the phone. The answer is what goes in the post, the story or the profile. */
  upload(bucket: PhotoBucket, uri: string, onProgress?: (part: number) => void): Promise<string>;
  /** Where to read each one. The ones this person cannot see are missing. */
  links(refs: string[]): Promise<Record<string, PhotoLink>>;
}
export interface CheckInProof {
  code?: string;
  lat?: number;
  lng?: number;
  accuracyM?: number;
}
export type CheckInResult =
  | { status: 'done'; communities: number }
  | { status: 'invalid_code' | 'needs_code' | 'too_far' | 'rate_limited' | 'requires_payment' };
/** `url`: where to pay. The seat is kept until `expiresAt`. */
export type RegisterResult = { status: 'confirmed' } | { status: 'requires_payment'; url: string };
export interface Selling {
  /** The payments are open in the app. */
  isOpen: boolean;
  /** Stripe approved who organizes. */
  isReady: boolean;
  feePercent: number;
}
export interface EventService {
  list(filter?: EventFilter, cursor?: string): Promise<Page<EventView>>;
  byId(id: string): Promise<EventView>;
  agenda(): Promise<EventView[]>;
  setGoing(id: string, on: boolean): Promise<void>;
  setSaved(id: string, on: boolean): Promise<void>;
  /** Everyone who goes and has a profile here; connections first. */
  people(id: string): Promise<User[]>;
  /** Also confirms the presence. */
  register(id: string, lotId: string): Promise<RegisterResult>;
  /** Only on the day of the event. `communities`: how many of them gained points. */
  checkIn(id: string, proof?: CheckInProof): Promise<CheckInResult>;
  /** For who organizes: what the others point the camera at, or type. It changes all the time. */
  checkInCode(id: string): Promise<{ token: string; digits: string; expiresAt: string }>;
  cancel(id: string): Promise<void>;
  /** Gives a paid seat back. The money returns by the same way it came. */
  refund(id: string): Promise<void>;
  /** Whether this person can charge for an event. */
  selling(): Promise<Selling>;
  /** Registers where to receive. An address when Stripe still needs something from the person. */
  startSelling(): Promise<{ isReady: boolean; url?: string }>;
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
  /** Who asked to join a private community. Only for who runs it. */
  pending(id: string): Promise<User[]>;
  answerMember(id: string, userId: string, accept: boolean): Promise<void>;
  /** Only the founder chooses who helps. */
  setModerator(id: string, userId: string, on: boolean): Promise<void>;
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
  suggestions(filter?: PeopleFilter, cursor?: string): Promise<Page<UserView>>;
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
  /** Oldest first; the cursor brings the ones before. */
  messages(threadId: string, cursor?: string): Promise<Page<MessageView>>;
  send(threadId: string, text: string, attachment?: Message['attachment']): Promise<void>;
  remove(messageId: string): Promise<void>;
  /** Accepts or refuses the conversation of somebody without a connection. */
  answerRequest(threadId: string, accept: boolean): Promise<void>;
  /** Tells the other side that I am writing. */
  typing(threadId: string): void;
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
  /** Whether the person let the coach read the workouts and the recovery. */
  hasConsent(): Promise<boolean>;
  /** Taking it back erases the conversation and the health data. */
  setConsent(on: boolean): Promise<void>;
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
  /** Spends the code that the maker sent back with the person. Which device it was. */
  finishConnect(code: string, state: string): Promise<DeviceId>;
  /** Reads what is new in the health store of this phone. True when something may have changed. */
  sync(): Promise<boolean>;
  /** Workouts on the watch that are not in the profile yet. Null when no device is connected. */
  workouts(): Promise<NewActivity[] | null>;
  /** Oldest first, and the last one is today. Empty when no device is connected. */
  history(days: number): Promise<HealthDay[]>;
  /** Only for the demo: pretends today's recovery is another one. Null goes back. */
  simulateRecovery(value: number | null): Promise<void>;
}
export type ProPlan = 'monthly' | 'yearly';
export interface ProOffer {
  /** Reais. */
  monthly: number;
  yearly: number;
  trialDays: number;
}
export interface Subscription {
  provider: 'stripe' | 'app_store' | 'play_store';
  plan: ProPlan;
  status: string;
  /** When it renews, or ends when `willEnd`. */
  until: string;
  willEnd: boolean;
}
export interface ProService {
  isPro(): Promise<boolean>;
  subscription(): Promise<Subscription | null>;
  /** What can be bought now. Null when payments are off. */
  offer(): Promise<ProOffer | null>;
  /** Address of the payment page. Pro only starts when the payment is confirmed. */
  checkout(plan: ProPlan): Promise<string>;
  /** Looks for a subscription already paid. True when there is one. */
  restore(): Promise<boolean>;
  /** Address where the person changes or cancels the subscription. */
  manage(): Promise<string>;
  /** Only for the demo. */
  setPro(on: boolean): Promise<void>;
  /** True the first time only; remembers that the trigger was used. */
  claimPaywall(trigger: PaywallTrigger): Promise<boolean>;
  /** The first of these moments that the person already lived in the app and has not used yet. */
  claimDuePaywall(triggers: readonly DueTrigger[]): Promise<DueTrigger | null>;
}
export interface NotificationService {
  list(cursor?: string): Promise<Page<NotificationView>>;
  markRead(id: string): Promise<void>;
  markAllRead(): Promise<void>;
  /** Tells the server the address of this phone, when the person allowed notices on it. */
  register(): Promise<void>;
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

export type ReportTarget =
  'profile' | 'post' | 'comment' | 'story' | 'message' | 'community' | 'event';
export const REPORT_REASONS = [
  'spam',
  'harassment',
  'hate',
  'nudity',
  'violence',
  'self_harm',
  'minor_safety',
  'fraud',
  'other',
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export interface SafetyService {
  report(target: ReportTarget, id: string, reason: ReportReason, details?: string): Promise<void>;
  /** Neither side sees the other any more. */
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
  blocked(): Promise<User[]>;
  /** What the moderation decided about me. */
  decisions(): Promise<Decision[]>;
  /** Asks for another look, once for each decision. */
  appeal(decisionId: string, text: string): Promise<void>;
}

/* The panel of the team. The server asks for the role and the second factor at every call. */

export type ModerationAction = 'remove' | 'restore' | 'warn' | 'suspend' | 'reinstate' | 'dismiss';
export interface Decision {
  id: string;
  target: ReportTarget;
  action: ModerationAction;
  note?: string;
  until?: string;
  createdAt: string;
  appeal?: string;
  answer?: string;
  /** Undefined while nobody answered the appeal. */
  accepted?: boolean;
}
/** Everything reported about one thing, together. */
export interface Reported {
  target: ReportTarget;
  id: string;
  total: number;
  since: string;
  reasons: ReportReason[];
  details: string[];
  urgent: boolean;
  /** Undefined when its author already erased it. */
  state?: string;
  text: string;
  images: string[];
  subject?: { id: string; name: string; status: string; decisions: number };
}
export interface Appeal {
  id: string;
  target: ReportTarget;
  action: ModerationAction;
  note?: string;
  appeal: string;
  appealedAt: string;
  isMine: boolean;
  subject: { id: string; name: string };
}
export interface LogLine {
  id: string;
  action: string;
  target?: string;
  createdAt: string;
  actor?: string;
  subject?: string;
}
/** Never says who saw it. */
export interface AppError {
  id: string;
  build: string;
  platform: string;
  screen: string;
  message: string;
  total: number;
  lastAt: string;
}
export type NewsInput = Pick<News, 'section' | 'title' | 'summary' | 'source' | 'sport'> & {
  url: string;
};
export interface TeamService {
  queue(): Promise<Reported[]>;
  decide(input: {
    target: ReportTarget;
    id: string;
    action: ModerationAction;
    note?: string;
    days?: number;
  }): Promise<void>;
  appeals(): Promise<Appeal[]>;
  answerAppeal(id: string, accept: boolean, answer?: string): Promise<void>;
  log(): Promise<LogLine[]>;
  /** What broke in the app in the last 7 days. */
  errors(): Promise<AppError[]>;
  saveNews(input: NewsInput): Promise<void>;
  removeNews(id: string): Promise<void>;
}

export interface Services {
  photo: PhotoService;
  team: TeamService;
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
  safety: SafetyService;
  /** Back to the initial state of the demo (APP.md, 7.2). */
  restoreDemo(): Promise<void>;
}
