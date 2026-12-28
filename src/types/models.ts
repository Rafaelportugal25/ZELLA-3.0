import { z } from 'zod';

const id = z.string().min(1);
const isoDate = z.iso.datetime();
const count = z.number().int().nonnegative();

export const SportId = z.enum([
  'run',
  'cycling',
  'hyrox',
  'crossfit',
  'triathlon',
  'swim',
  'strength',
  'padel',
  'beach_tennis',
  'tennis',
  'soccer',
  'yoga',
]);
export type SportId = z.infer<typeof SportId>;

export const CityId = z.enum(['rj', 'sp']);
export type CityId = z.infer<typeof CityId>;

export const Level = z.enum(['beginner', 'intermediate', 'advanced']);
export type Level = z.infer<typeof Level>;

export const TrainingTime = z.enum(['early', 'lunch', 'afternoon', 'evening', 'weekend']);
export type TrainingTime = z.infer<typeof TrainingTime>;
/** Days (Monday is 1) and hours ("14:00") when a person trains. */
export const TrainingSlot = z.object({
  days: z.array(z.number().int().min(1).max(7)),
  from: z.string(),
  to: z.string(),
});
export type TrainingSlot = z.infer<typeof TrainingSlot>;

export const DeviceId = z.enum(['apple_health', 'health_connect', 'garmin', 'whoop', 'oura']);
export type DeviceId = z.infer<typeof DeviceId>;

export const Tier = z.enum(['bronze', 'silver', 'gold', 'elite']);
export type Tier = z.infer<typeof Tier>;

/* ---------- People ---------- */

export const PersonalRecord = z.object({
  id,
  sport: SportId,
  label: z.string(),
  /** Seconds for `time`, kilograms for `weight`. */
  kind: z.enum(['time', 'weight']),
  value: z.number().positive(),
  date: isoDate,
  /** Imported from a watch, not typed in. */
  verified: z.boolean(),
});
export type PersonalRecord = z.infer<typeof PersonalRecord>;

export const ResumeItem = z.object({
  id,
  kind: z.enum(['race', 'club', 'sponsor', 'certification']),
  title: z.string(),
  start: isoDate,
  /** Missing means "until today" for clubs and sponsors. */
  end: isoDate.optional(),
  resultSec: z.number().int().positive().optional(),
  placing: z.string().optional(),
});
export type ResumeItem = z.infer<typeof ResumeItem>;

export const Recommendation = z.object({
  id,
  authorId: id,
  text: z.string(),
  createdAt: isoDate,
  /** Who wrote it, enough to show the name and the picture. */
  author: z.object({ id, name: z.string(), headline: z.string() }).optional(),
});
export type Recommendation = z.infer<typeof Recommendation>;

export const GoalKind = z.enum([
  'faster_stronger',
  'race',
  'consistency',
  'lose_weight',
  'compete',
  'meet_people',
]);
export type GoalKind = z.infer<typeof GoalKind>;

/** `eventId` or `date` only when the goal is a race. */
export const Goal = z.object({
  kind: GoalKind,
  eventId: id.optional(),
  date: isoDate.optional(),
});
export type Goal = z.infer<typeof Goal>;

/** Parts of the profile a person can keep to themselves. */
export const ProfileSection = z.enum([
  'activity',
  'resume',
  'records',
  'medals',
  'recommendations',
  'health',
]);
export type ProfileSection = z.infer<typeof ProfileSection>;

export const Visibility = z.enum(['public', 'connections', 'private']);
export type Visibility = z.infer<typeof Visibility>;

export const User = z.object({
  id,
  name: z.string().min(2),
  /** Known only to the person: it comes from the birth date, which never leaves the server. */
  age: z.number().int().min(0).max(130).optional(),
  headline: z.string(),
  bio: z.string(),
  city: CityId,
  neighborhood: z.string(),
  /** Empty until the person answers the first questions. The first one is the main sport. */
  sports: z.array(SportId),
  level: Level,
  times: z.array(TrainingTime),
  /** The exact days and hours. Only the person sees them. */
  schedule: z.array(TrainingSlot).optional(),
  goal: Goal.optional(),
  xp: count,
  isPro: z.boolean(),
  /** Connections that exist in the demo data. `connectionsCount` is the full number shown. */
  connectionIds: z.array(id),
  connectionsCount: count,
  followersCount: count.optional(),
  followingIds: z.array(id),
  /** Totals for the last 12 months. */
  stats: z.object({
    workouts: count,
    km: count,
    steps: count.default(0),
    hours: z.number().nonnegative(),
    races: count,
  }),
  records: z.array(PersonalRecord),
  resume: z.array(ResumeItem),
  medalIds: z.array(id),
  recommendations: z.array(Recommendation),
  /** Highlights, as `post:<id>` or `medal:<id>`. */
  pinned: z.array(z.string()).optional(),
  /** Addresses without the protocol. */
  links: z.array(z.string()).optional(),
  /** Seed of the picture (camera roll). Null goes back to the initials. */
  photo: z.string().nullable().optional(),
  /** Null goes back to the blue gradient. */
  cover: z.object({ seed: z.string(), sport: SportId }).nullable().optional(),
  /** Sections missing here follow the defaults of src/lib/profile.ts. */
  visibility: z.partialRecord(ProfileSection, Visibility).optional(),
});
export type User = z.infer<typeof User>;

export const Medal = z.object({ id, name: z.string(), requirement: z.string() });
export type Medal = z.infer<typeof Medal>;

/* ---------- Training ---------- */

export const Activity = z.object({
  id,
  userId: id,
  sport: SportId,
  title: z.string().min(1),
  description: z.string().optional(),
  startedAt: isoDate,
  durationSec: z.number().int().positive(),
  distanceKm: z.number().positive().optional(),
  steps: count.optional(),
  elevationM: count.optional(),
  avgHr: z.number().int().positive().optional(),
  maxHr: z.number().int().positive().optional(),
  calories: count.optional(),
  sets: count.optional(),
  volumeKg: count.optional(),
  matches: count.optional(),
  stations: count.optional(),
  neighborhood: z.string(),
  /** Set when the workout broke a record, e.g. "10 km". */
  recordLabel: z.string().optional(),
  /** Seeds for SportImage. */
  photos: z.array(z.string()).optional(),
  source: z.enum(['watch', 'live', 'manual']),
  visibility: Visibility,
});
export type Activity = z.infer<typeof Activity>;

export const NewActivity = Activity.omit({ id: true, userId: true }).extend({
  /** The person chose the hour, so it cannot move to make room for another workout. */
  isExact: z.boolean().optional(),
});
export type NewActivity = z.infer<typeof NewActivity>;

/** What a watch did not measure is missing: no watch tells everything. */
export const HealthDay = z.object({
  date: isoDate,
  recovery: z.number().int().min(0).max(100).optional(),
  /** The recovery was worked out by ZELLA from the usual of the person, not sent by the watch. */
  isEstimated: z.boolean().optional(),
  sleepHours: z.number().min(0).max(24).optional(),
  sleepQuality: z.number().int().min(0).max(100).optional(),
  hrv: z.number().int().positive().optional(),
  restingHr: z.number().int().positive().optional(),
  strain: z.number().min(0).max(21).optional(),
});
export type HealthDay = z.infer<typeof HealthDay>;

export const WorkoutBlock = z.object({
  phase: z.enum(['warmup', 'main', 'cooldown']),
  text: z.string(),
  minutes: z.number().int().positive(),
});

export const PlannedWorkout = z.object({
  sport: SportId,
  title: z.string(),
  zone: z.number().int().min(1).max(5),
  blocks: z.array(WorkoutBlock).min(1),
  why: z.string(),
});
export type PlannedWorkout = z.infer<typeof PlannedWorkout>;

/** `open`: no race ahead. `recover`: the days after one. */
export const PlanPhase = z.enum(['base', 'build', 'peak', 'taper', 'race', 'recover', 'open']);
export type PlanPhase = z.infer<typeof PlanPhase>;

/** What today's recovery did to today's session. */
export const PlanAdjustment = z.object({
  kind: z.enum(['kept', 'eased', 'swapped']),
  recovery: z.number().int().min(0).max(100),
  before: PlannedWorkout,
});
export type PlanAdjustment = z.infer<typeof PlanAdjustment>;

export const PlanDay = z.object({
  date: isoDate,
  status: z.enum(['done', 'missed', 'planned', 'rest']),
  workout: PlannedWorkout.nullable(),
  locked: z.boolean(),
  phase: PlanPhase,
  isLight: z.boolean(),
  /** Only today, for Pro with a device. */
  adjustment: PlanAdjustment.optional(),
  /** The coach changed this day. */
  isChanged: z.boolean(),
  /** What was registered that day. */
  trained: z
    .object({ activityId: id, sport: SportId, title: z.string(), minutes: z.number() })
    .optional(),
});
export type PlanDay = z.infer<typeof PlanDay>;

/** A new version of the plan, as a structured diff. The coach always answers in this format. */
export const PlanChange = z.object({
  days: z
    .array(
      z.object({
        date: isoDate,
        before: PlannedWorkout.nullable(),
        after: PlannedWorkout.nullable(),
      }),
    )
    .min(1),
  /** Minutes planned for the next 7 days, before and after. */
  minutes: z.object({ before: count, after: count }),
  /** With a new race the whole plan is generated again: `days` only shows the first changes. */
  goal: Goal.optional(),
});
export type PlanChange = z.infer<typeof PlanChange>;

export const CoachIntent = z.enum([
  'tired',
  'pain',
  'emergency',
  'swap',
  'rest',
  'harder',
  'lighter',
  'short',
  'race',
  'advice',
  'unknown',
]);
export type CoachIntent = z.infer<typeof CoachIntent>;

export const CoachReply = z.object({
  intent: CoachIntent,
  text: z.string().min(1),
  /** What the coach did to get there, shown while it thinks. */
  steps: z.array(z.string()).min(1),
  change: PlanChange.nullable(),
});
export type CoachReply = z.infer<typeof CoachReply>;

/* ---------- Feed ---------- */

const postBase = {
  id,
  authorId: id,
  createdAt: isoDate,
  editedAt: isoDate.optional(),
  text: z.string().optional(),
  kudosCount: count,
};

export const Post = z.discriminatedUnion('type', [
  z.object({ ...postBase, type: z.literal('workout'), activityId: id }),
  z.object({
    ...postBase,
    type: z.literal('achievement'),
    title: z.string(),
    sport: SportId,
    challengeId: id.optional(),
  }),
  z.object({
    ...postBase,
    type: z.literal('checkin'),
    eventId: id,
    withIds: z.array(id),
    points: count,
  }),
  z.object({
    ...postBase,
    type: z.literal('photo'),
    sport: SportId,
    /** Seeds for SportImage; one per slide. Empty means a text-only post. */
    images: z.array(z.string()),
  }),
  z.object({ ...postBase, type: z.literal('news'), newsId: id }),
  z.object({
    ...postBase,
    type: z.literal('media'),
    kind: z.enum(['podcast', 'book']),
    title: z.string(),
    by: z.string(),
    minutes: z.number().int().positive(),
  }),
  z.object({ ...postBase, type: z.literal('community'), communityId: id, title: z.string() }),
]);
export type Post = z.infer<typeof Post>;
export type PostType = Post['type'];
/** What a person writes by hand. Workouts and check-ins create their own posts. */
export type NewPost =
  | { type: 'photo'; sport: SportId; text?: string; images: string[] }
  | { type: 'achievement'; sport: SportId; text?: string; title: string; challengeId?: string };

/** Quick reactions. Any of them counts as one kudos. */
export const REACTIONS = ['🔥', '💪', '👏', '⚡'] as const;
export type Reaction = (typeof REACTIONS)[number];

export const Comment = z.object({
  id,
  postId: id,
  authorId: id,
  text: z.string().min(1),
  createdAt: isoDate,
  likes: count,
  replyToId: id.optional(),
  editedAt: isoDate.optional(),
});
export type Comment = z.infer<typeof Comment>;

export const StoryFrame = z.object({
  id,
  sport: SportId,
  text: z.string(),
  createdAt: isoDate,
  /** Background: a picture of the camera roll or one of `storyGradients`. Missing: a photo of the sport. */
  photo: z.string().optional(),
  gradient: z.enum(['blue', 'night', 'graphite', 'ink']).optional(),
});
export type StoryFrame = z.infer<typeof StoryFrame>;
export const NewStoryFrame = StoryFrame.omit({ id: true, createdAt: true });
export type NewStoryFrame = z.infer<typeof NewStoryFrame>;

export const Story = z.object({
  userId: id,
  frames: z.array(StoryFrame).min(1),
  seen: z.boolean(),
});
export type Story = z.infer<typeof Story>;

export const News = z.object({
  id,
  section: z.enum(['run', 'hyrox', 'market', 'science']),
  title: z.string(),
  summary: z.string(),
  source: z.string(),
  minutes: z.number().int().positive(),
  publishedAt: isoDate,
  sport: SportId,
  /** Demo content must be labelled as such. */
  isDemo: z.boolean(),
  /** The original article. */
  url: z.string().optional(),
});
export type News = z.infer<typeof News>;

/* ---------- Events and communities ---------- */

export const EventLot = z.object({
  id,
  name: z.string(),
  /** Reais. Zero means free. */
  price: z.number().nonnegative(),
  soldOut: z.boolean(),
});
export type EventLot = z.infer<typeof EventLot>;

export const SportEvent = z.object({
  id,
  name: z.string(),
  sport: SportId,
  city: CityId,
  neighborhood: z.string(),
  venue: z.string(),
  startsAt: isoDate,
  distance: z.string().optional(),
  level: Level.or(z.literal('all')),
  description: z.string(),
  rules: z.array(z.string()),
  kit: z.array(z.string()),
  communityId: id,
  lots: z.array(EventLot).min(1),
  capacity: z.number().int().positive(),
  goingIds: z.array(id),
  goingCount: count,
  featured: z.boolean(),
  /** Total climb of the course, for sports with a route. */
  elevationM: z.number().nonnegative().optional(),
  /** The course only goes up. */
  uphill: z.boolean().optional(),
  endsAt: isoDate.optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  isCancelled: z.boolean().optional(),
});
export type SportEvent = z.infer<typeof SportEvent>;
export type NewEvent = Pick<
  SportEvent,
  | 'name'
  | 'sport'
  | 'neighborhood'
  | 'venue'
  | 'startsAt'
  | 'distance'
  | 'level'
  | 'description'
  | 'communityId'
  | 'capacity'
> & {
  price: number;
  endsAt?: string;
  /** Where the check-in is accepted. Without a point, only the code of the organizer counts. */
  lat?: number;
  lng?: number;
  radiusM?: number;
};

export const Community = z.object({
  id,
  name: z.string(),
  kind: z.enum(['club', 'box', 'coaching', 'group']),
  sports: z.array(SportId).min(1),
  city: CityId,
  neighborhood: z.string(),
  description: z.string(),
  rules: z.array(z.string()),
  isPrivate: z.boolean(),
  founderId: id,
  moderatorIds: z.array(id),
  /** Members that exist in the demo data; `memberCount` is the full number. */
  memberIds: z.array(id),
  memberCount: count,
  activeMembers: z.number().int().positive(),
  /** Points of the last 30 days: 1 per training hour, 5 per check-in. */
  points: count,
  previousPosition: z.number().int().positive(),
  /** Picture chosen by the founder. Without it, one comes from the id. */
  cover: z.object({ sport: SportId, seed: z.string() }).optional(),
});
export type Community = z.infer<typeof Community>;
/** What the founder writes. */
export type CommunityInput = Pick<
  Community,
  | 'name'
  | 'kind'
  | 'sports'
  | 'city'
  | 'neighborhood'
  | 'description'
  | 'rules'
  | 'isPrivate'
  | 'cover'
>;

export const Challenge = z.object({
  id,
  communityId: id,
  title: z.string(),
  description: z.string(),
  sport: SportId,
  unit: z.enum(['km', 'h', 'workouts']),
  goal: z.number().positive(),
  communityGoal: z.number().positive(),
  communityProgress: z.number().nonnegative(),
  /** What its creator had done that day before creating it. */
  alreadyDone: z.number().nonnegative().optional(),
  startsAt: isoDate,
  endsAt: isoDate,
  progress: z.array(z.object({ userId: id, value: z.number().nonnegative() })),
});
export type Challenge = z.infer<typeof Challenge>;
export type NewChallenge = Omit<
  Challenge,
  'id' | 'communityGoal' | 'communityProgress' | 'progress' | 'alreadyDone'
>;

/* ---------- Inbox ---------- */

export const Message = z.object({
  id,
  threadId: id,
  authorId: id,
  text: z.string(),
  createdAt: isoDate,
  /** Something of the app shared as a card. */
  attachment: z.object({ kind: z.enum(['activity', 'event', 'post', 'community']), id }).optional(),
});
export type Message = z.infer<typeof Message>;

export const Thread = z.object({
  id,
  /** Group threads belong to a community. */
  communityId: id.optional(),
  memberIds: z.array(id).min(1),
  unread: count,
});
export type Thread = z.infer<typeof Thread>;

export const Notification = z.object({
  id,
  kind: z.enum([
    'kudos',
    'comment',
    'connection',
    'event',
    'community',
    'plan',
    'record',
    'moderation',
  ]),
  actorId: id.optional(),
  text: z.string(),
  href: z.string().startsWith('/'),
  createdAt: isoDate,
  read: z.boolean(),
});
export type Notification = z.infer<typeof Notification>;

export const XpEntry = z.object({
  id,
  reason: z.enum(['workout', 'checkin', 'streak', 'challenge', 'community']),
  amount: z.number().int().positive(),
  createdAt: isoDate,
});
export type XpEntry = z.infer<typeof XpEntry>;
