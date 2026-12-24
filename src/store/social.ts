import type {
  Activity,
  Challenge,
  Comment,
  Community,
  CommunityInput,
  Message,
  Post,
  Reaction,
  SportEvent,
  StoryFrame,
  Recommendation,
  XpEntry,
} from '@/types/models';

import { createPersisted } from './persisted';

export type ConnectionStatus = 'none' | 'sent' | 'received' | 'connected';
type Flags = Record<string, boolean>;

/** What the user did, kept apart from the seeds: seeds move with the date, this does not. */
export interface SocialState {
  kudos: Flags;
  /** The emoji chosen for a kudos, when it was not the plain one. */
  reactions: Record<string, Reaction | undefined>;
  savedPosts: Flags;
  hiddenPosts: Flags;
  /** People whose posts and stories stay out of the feed. */
  muted: Flags;
  likedComments: Flags;
  comments: Comment[];
  posts: Post[];
  activities: Activity[];
  seenStories: Flags;
  /** Mine. They leave the app after 24 hours. */
  stories: StoryFrame[];
  following: Flags;
  connections: Record<string, ConnectionStatus>;
  going: Flags;
  savedEvents: Flags;
  /** Event id → lot bought. */
  registrations: Record<string, string>;
  /** Created by the user. */
  events: SportEvent[];
  /** Event id → when the check-in happened. */
  checkins: Record<string, string>;
  memberships: Flags;
  /** Private communities I asked to join. */
  joinRequests: Flags;
  communities: Community[];
  /** Community id → what the founder changed. */
  communityEdits: Record<string, CommunityInput>;
  challenges: Flags;
  /** Created by the user. */
  newChallenges: Challenge[];
  /** Challenge id → start of the edition I completed. Seeded ones start again every month. */
  challengesDone: Record<string, string>;
  messages: Message[];
  /** Thread id → when it was last read. */
  threadsReadAt: Record<string, string>;
  /** Message id → my reaction. */
  messageReactions: Record<string, Reaction | undefined>;
  readNotifications: Flags;
  /** Newest first. */
  recentSearches: string[];
  xp: XpEntry[];
  /** Person id → what I wrote about them. */
  recommendations: Record<string, Recommendation | undefined>;
}

export const useSocial = createPersisted<SocialState>('social', {
  kudos: {},
  reactions: {},
  savedPosts: {},
  hiddenPosts: {},
  muted: {},
  likedComments: {},
  comments: [],
  posts: [],
  activities: [],
  seenStories: {},
  stories: [],
  following: {},
  connections: {},
  going: {},
  savedEvents: {},
  registrations: {},
  events: [],
  checkins: {},
  memberships: {},
  joinRequests: {},
  communities: [],
  communityEdits: {},
  challenges: {},
  newChallenges: [],
  challengesDone: {},
  messages: [],
  threadsReadAt: {},
  messageReactions: {},
  readNotifications: {},
  recentSearches: [],
  xp: [],
  recommendations: {},
});
