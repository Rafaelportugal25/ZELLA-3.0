import { z } from 'zod';

import { REPORT_REASONS } from '@/services/types';

import { tierFor } from '@/lib/scoring';
import {
  Activity,
  Challenge,
  Comment,
  Community,
  Message,
  News,
  Notification,
  Post,
  REACTIONS,
  SportEvent,
  SportId,
  Story,
  Thread,
  User,
  XpEntry,
} from '@/types/models';

/* The answers of the database, checked at the door. Same shapes as src/services/types.ts. */

const Reaction = z.enum(REACTIONS);
const count = z.number().int().nonnegative();
const flag = z.boolean().default(false);

export const PersonView = User.extend({
  stats: User.shape.stats.extend({ minutes: count.optional() }),
  isMe: z.boolean(),
  connection: z.enum(['none', 'sent', 'received', 'connected']),
  isFollowing: z.boolean(),
  mutualCount: count,
  onboarded: z.boolean().optional(),
  hasBirthDate: z.boolean().optional(),
  isStaff: z.boolean().optional(),
}).transform(({ stats: { minutes, ...stats }, ...user }) => ({
  ...user,
  stats: minutes === undefined ? stats : { ...stats, hours: Math.round(minutes / 6) / 10 },
  tier: tierFor(user.xp),
}));

export const PostView = z.intersection(
  Post,
  z.object({
    author: User,
    isMine: z.boolean(),
    hasKudos: z.boolean(),
    reaction: Reaction.optional(),
    isSaved: z.boolean(),
    isUnderReview: z.boolean().optional(),
    commentCount: count,
    activity: Activity.optional(),
    event: SportEvent.optional(),
    news: News.optional(),
    community: Community.optional(),
    companions: z.array(User).optional(),
  }),
);
export const ActivityView = Activity.extend({
  author: User,
  isMine: z.boolean(),
  post: PostView.optional(),
  kudosFrom: z.array(User),
  previous: Activity.optional(),
  route: z.array(z.array(z.number()).min(2)).optional(),
  isRouteShared: z.boolean().optional(),
});
export const CommentView = Comment.extend({
  author: User,
  isLiked: z.boolean(),
  isMine: z.boolean(),
});
export const StoryView = Story.extend({ author: User, isMine: z.boolean() });

export const EventView = SportEvent.extend({
  isGoing: z.boolean(),
  isSaved: z.boolean(),
  registeredLotId: z.string().nullable(),
  checkedInAt: z.string().nullable(),
  isCheckInShared: z.boolean(),
  connectionsGoing: z.array(User),
  organizer: Community,
  canManage: z.boolean(),
  order: z
    .object({
      state: z.enum([
        'reserved',
        'processing',
        'paid',
        'refunding',
        'refunded',
        'failed',
        'disputed',
      ]),
      price: z.number(),
      canRefund: z.boolean(),
    })
    .optional(),
});
export const Selling = z.object({
  isOpen: z.boolean(),
  isReady: z.boolean(),
  feePercent: z.number(),
});
export const Subscription = z.object({
  provider: z.enum(['stripe', 'app_store', 'play_store']),
  plan: z.enum(['monthly', 'yearly']),
  status: z.string(),
  until: z.string(),
  willEnd: z.boolean(),
});
export const ProOffer = z.object({
  monthly: z.number(),
  yearly: z.number(),
  trialDays: z.number(),
});

const ranked = {
  position: z.number().int().positive(),
  change: z.number().int(),
  points: z.number(),
  pointsPerMember: z.number(),
};
/** Points are fractions of hours in the database. */
const TeamInRanking = Community.extend({ points: z.number() });
export const CommunityView = TeamInRanking.extend({
  ...ranked,
  role: z.enum(['founder', 'moderator', 'member']).nullable(),
  isPending: z.boolean(),
  people: z.array(User),
  pendingCount: count,
});
export const RankedCommunity = z.object({ ...ranked, community: TeamInRanking });
export const CommunityPerson = z.object({ user: User, points: z.number() });
export const ChallengeView = Challenge.extend({
  community: Community,
  joined: z.boolean(),
  myProgress: z.number(),
  isDone: z.boolean(),
  isShared: z.boolean(),
  isOver: z.boolean(),
  ranking: z.array(z.object({ user: User, value: z.number() })),
});

export const MessageView = Message.extend({
  author: User,
  isMine: z.boolean(),
  isSeen: z.boolean(),
  reaction: Reaction.optional(),
  reactions: z.array(Reaction).optional(),
  activity: Activity.optional(),
  event: SportEvent.optional(),
  post: PostView.optional(),
  community: Community.optional(),
});
export const ThreadInfo = Thread.extend({
  title: z.string(),
  members: z.array(User),
  isRequest: flag,
});
export const ThreadView = ThreadInfo.extend({ lastMessage: MessageView });
export const NotificationView = Notification.extend({ actor: PersonView.optional() });

export const SearchResult = z.object({
  people: z.array(PersonView),
  communities: z.array(CommunityView),
  events: z.array(EventView),
  posts: z.array(PostView),
});
export const Pulse = z.object({
  sellingOut: z.array(EventView),
  trends: z.array(z.object({ sport: SportId, change: z.number() })),
  news: z.array(News),
});
export const Published = z.object({
  activity: Activity,
  post: Post.nullable(),
  communities: count,
  completed: z.array(z.string()),
});
export const CheckIn = z.object({
  error: z
    .enum(['rate_limited', 'invalid_code', 'needs_code', 'too_far', 'requires_payment'])
    .optional(),
  communities: count.optional(),
});
export const CheckInCode = z.object({
  token: z.string(),
  digits: z.string(),
  expiresAt: z.string(),
});

export const pageOf = <Item extends z.ZodType>(item: Item) =>
  z.object({ items: z.array(item), nextCursor: z.string().nullable() });
export { Activity, News, User, XpEntry, z };

export const Prefs = z.object({
  theme: z.enum(['dark', 'light', 'system']),
  units: z.enum(['km', 'mi']),
  silenced: z.partialRecord(Notification.shape.kind, z.boolean()),
  showMessageText: z.boolean(),
});

const Target = z.enum(['profile', 'post', 'comment', 'story', 'message', 'community', 'event']);
const Action = z.enum(['remove', 'restore', 'warn', 'suspend', 'reinstate', 'dismiss']);
const some = <T extends z.ZodType>(type: T) => type.nullish().transform((v) => v ?? undefined);
export const Decision = z.object({
  id: z.string(),
  target: Target,
  action: Action,
  note: some(z.string()),
  until: some(z.string()),
  createdAt: z.string(),
  appeal: some(z.string()),
  answer: some(z.string()),
  accepted: some(z.boolean()),
});
export const Reported = z.object({
  target: Target,
  id: z.string(),
  total: z.number(),
  since: z.string(),
  reasons: z.array(z.enum(REPORT_REASONS)),
  details: z.array(z.string()),
  urgent: z.boolean(),
  state: some(z.string()),
  text: z.string(),
  images: z.array(z.string()),
  subject: some(
    z.object({ id: z.string(), name: z.string(), status: z.string(), decisions: z.number() }),
  ),
});
export const Appeal = z.object({
  id: z.string(),
  target: Target,
  action: Action,
  note: some(z.string()),
  appeal: z.string(),
  appealedAt: z.string(),
  isMine: z
    .boolean()
    .nullish()
    .transform((v) => v ?? false),
  subject: z.object({ id: z.string(), name: z.string() }),
});
export const LogLine = z.object({
  id: z.string(),
  action: z.string(),
  target: some(z.string()),
  createdAt: z.string(),
  actor: some(z.string()),
  subject: some(z.string()),
});
export const AppError = z.object({
  id: z.string(),
  build: z.string(),
  platform: z.string(),
  screen: z.string(),
  message: z.string(),
  total: z.number(),
  lastAt: z.string(),
});
