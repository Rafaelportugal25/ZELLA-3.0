/* ---------- People ---------- */

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(name) between 2 and 80),
  headline text not null default '' check (length(headline) <= 120),
  bio text not null default '' check (length(bio) <= 600),
  city public.city_id,
  neighborhood text check (length(neighborhood) between 1 and 60),
  sports public.sport_id[] not null default '{}' check (cardinality(sports) <= 12 and app.is_list(sports)),
  level public.level,
  times public.training_time[] not null default '{}' check (cardinality(times) <= 4 and app.is_list(times)),
  goal_kind public.goal_kind,
  goal_event_id uuid,
  goal_date timestamptz,
  photo text,
  cover jsonb,
  links text[] not null default '{}' check (cardinality(links) <= 3 and app.are_links(links)),
  pinned text[] not null default '{}' check (cardinality(pinned) <= 3 and app.are_short(pinned, 60)),
  onboarded boolean not null default false,
  xp int not null default 0 check (xp >= 0),
  connections_count int not null default 0 check (connections_count >= 0),
  followers_count int not null default 0 check (followers_count >= 0),
  status public.account_status not null default 'active',
  suspended_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search text generated always as (app.plain(name || ' ' || headline || ' ' || coalesce(neighborhood, ''))) stored,
  check (app.is_image(photo, id)),
  check (app.is_cover(cover, id)),
  -- An account may be incomplete, but only before the onboarding ends.
  check (not onboarded or (city is not null and neighborhood is not null and level is not null
    and cardinality(sports) > 0 and cardinality(times) > 0))
);
create index on public.profiles using gin (search extensions.gin_trgm_ops);
create index on public.profiles (city, level) where onboarded;
create index on public.profiles (goal_event_id);
create trigger touch before update on public.profiles for each row execute function app.touch();

-- Never leaves the API but for its owner.
create table public.profile_private (
  id uuid primary key references public.profiles on delete cascade,
  birth_date date check (birth_date > '1900-01-01')
);
create table public.user_prefs (
  user_id uuid primary key references public.profiles on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  units text not null default 'km' check (units in ('km', 'mi')),
  silenced public.notification_kind[] not null default '{}'
    check (cardinality(silenced) <= 10 and app.is_list(silenced)),
  show_message_text boolean not null default false,
  updated_at timestamptz not null default now()
);
create trigger touch before update on public.user_prefs for each row execute function app.touch();

create table public.profile_visibility (
  user_id uuid not null references public.profiles on delete cascade,
  section public.profile_section not null,
  visibility public.visibility not null,
  primary key (user_id, section)
);
create table public.personal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  sport public.sport_id not null,
  label text not null check (length(label) between 1 and 40),
  kind text not null check (kind in ('time', 'weight')),
  value numeric(10, 2) not null check (value > 0),
  date timestamptz not null,
  -- Only the server says a record came from a device.
  verified boolean not null default false,
  activity_id uuid
);
create index on public.personal_records (activity_id);
-- One typed by hand and one from the workouts. The profile shows the better of the two.
create unique index on public.personal_records (user_id, sport, label) where activity_id is null;
create unique index on public.personal_records (user_id, sport, label) where activity_id is not null;
create table public.resume_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('race', 'club', 'sponsor', 'certification')),
  title text not null check (length(title) between 1 and 120),
  starts_at timestamptz not null,
  ends_at timestamptz check (ends_at >= starts_at),
  result_sec int check (result_sec > 0),
  place text check (length(place) <= 40)
);
create index on public.resume_items (user_id, starts_at desc);
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  author_id uuid not null references public.profiles on delete cascade,
  text text not null check (length(text) between 1 and 600),
  created_at timestamptz not null default now(),
  unique (user_id, author_id),
  check (user_id <> author_id)
);
create index on public.recommendations (author_id);
create table public.user_medals (
  user_id uuid not null references public.profiles on delete cascade,
  medal_id text not null check (medal_id in ('m_first', 'm_streak7', 'm_streak30', 'm_10k', 'm_21k',
    'm_42k', 'm_race', 'm_race5', 'm_early', 'm_team', 'm_founder', 'm_100h')),
  earned_at timestamptz not null default now(),
  primary key (user_id, medal_id)
);

/* ---------- Network ---------- */

-- One row for each pair, whoever asked first.
create table public.connections (
  low_id uuid not null references public.profiles on delete cascade,
  high_id uuid not null references public.profiles on delete cascade,
  requested_by uuid not null references public.profiles on delete cascade,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (low_id, high_id),
  check (low_id < high_id),
  check (requested_by in (low_id, high_id))
);
create index on public.connections (high_id);
create index on public.connections (requested_by);
create table public.follows (
  follower_id uuid not null references public.profiles on delete cascade,
  followed_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index on public.follows (followed_id, created_at desc);
create table public.mutes (
  user_id uuid not null references public.profiles on delete cascade,
  muted_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, muted_id),
  check (user_id <> muted_id)
);
create index on public.mutes (muted_id);
create table public.blocks (
  blocker_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index on public.blocks (blocked_id);

/* ---------- Training ---------- */

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  sport public.sport_id not null,
  title text not null check (length(title) between 1 and 120),
  description text check (length(description) between 1 and 1000),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  duration_sec int not null check (duration_sec between 1 and 86400),
  distance_km numeric(7, 3) check (distance_km > 0 and distance_km <= 500),
  elevation_m int check (elevation_m between 0 and 9000),
  avg_hr int check (avg_hr between 30 and 240),
  max_hr int check (max_hr between 30 and 250),
  calories int check (calories between 0 and 20000),
  sets int check (sets between 0 and 200),
  volume_kg int check (volume_kg between 0 and 200000),
  matches int check (matches between 0 and 30),
  stations int check (stations between 0 and 40),
  neighborhood text not null default '' check (length(neighborhood) <= 60),
  record_label text check (length(record_label) <= 40),
  photos text[] not null default '{}' check (cardinality(photos) <= 4),
  source public.activity_source not null default 'manual',
  visibility public.visibility not null default 'public',
  -- Id given by the device, so the same workout is not imported twice.
  external_id text,
  created_at timestamptz not null default now(),
  check (app.are_images(photos, user_id)),
  check (ended_at = started_at + make_interval(secs => duration_sec)),
  -- Nobody trains twice at the same time.
  constraint activities_overlap exclude using gist
    (user_id with =, tstzrange(started_at, ended_at) with &&)
);
create index on public.activities (user_id, started_at desc);
create unique index on public.activities (user_id, external_id) where external_id is not null;
alter table public.personal_records add foreign key (activity_id)
  references public.activities on delete cascade;

create table public.activity_routes (
  activity_id uuid primary key references public.activities on delete cascade,
  -- [[lat, lng, seconds, altitude], …], only for the owner.
  points jsonb not null check (jsonb_typeof(points) = 'array'),
  -- Without the first and the last 200 m, for the others.
  shared_points jsonb check (jsonb_typeof(shared_points) = 'array'),
  is_shared boolean not null default false
);

-- A ledger: nothing is changed or erased, a reversal is one more entry.
create table public.xp_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  reason public.xp_reason not null,
  source_id text not null,
  step int not null default 1,
  amount int not null check (amount <> 0),
  created_at timestamptz not null default now(),
  unique (user_id, reason, source_id, step)
);
create index on public.xp_entries (user_id, created_at desc);

-- Points of the communities, by person and local day. Kept by triggers.
create table public.daily_points (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  seconds int not null default 0 check (seconds >= 0),
  checkins int not null default 0 check (checkins >= 0),
  primary key (user_id, day)
);
create index on public.daily_points (day);

create table public.plan_days (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  is_done boolean not null default false,
  locked boolean not null default false,
  -- A fixed session. Without it the day follows the generated plan; null workout is a rest day.
  has_workout boolean not null default false,
  workout jsonb check (workout is null or (has_workout and pg_column_size(workout) < 8000)),
  is_changed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
create trigger touch before update on public.plan_days for each row execute function app.touch();
create table public.coach_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  is_mine boolean not null,
  text text not null check (length(text) between 1 and 4000),
  change jsonb,
  state text check (state in ('pending', 'applied', 'undone')),
  created_at timestamptz not null default now(),
  check ((change is null) = (state is null))
);
create index on public.coach_messages (user_id, created_at desc);
create table public.coach_changes (
  message_id uuid primary key references public.coach_messages on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  -- What the days were before, to undo.
  before jsonb not null,
  applied_at timestamptz not null default now()
);
create index on public.coach_changes (user_id, applied_at desc);

/* ---------- Communities ---------- */

create table public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 3 and 80),
  kind text not null check (kind in ('club', 'box', 'coaching', 'group')),
  sports public.sport_id[] not null check (cardinality(sports) between 1 and 12 and app.is_list(sports)),
  city public.city_id not null,
  neighborhood text not null check (length(neighborhood) between 1 and 60),
  description text not null check (length(description) between 1 and 1000),
  rules text[] not null default '{}' check (cardinality(rules) <= 8 and app.are_short(rules, 200)),
  is_private boolean not null default false,
  founder_id uuid references public.profiles on delete set null,
  cover jsonb,
  member_count int not null default 0 check (member_count >= 0),
  state public.content_state not null default 'visible',
  created_at timestamptz not null default now(),
  search text generated always as (app.plain(name || ' ' || neighborhood || ' ' || description)) stored
);
create index on public.communities (city);
create index on public.communities (founder_id);
create index on public.communities using gin (search extensions.gin_trgm_ops);
create table public.community_members (
  community_id uuid not null references public.communities on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  role public.member_role not null default 'member',
  state public.member_state not null default 'active',
  joined_at timestamptz not null default now(),
  primary key (community_id, user_id),
  check (role = 'member' or state = 'active')
);
create index on public.community_members (user_id, state);
create unique index on public.community_members (community_id) where role = 'founder';
create table public.community_rank_snapshots (
  community_id uuid not null references public.communities on delete cascade,
  week date not null,
  position int not null check (position > 0),
  points int not null,
  primary key (community_id, week)
);
create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities on delete cascade,
  created_by uuid references public.profiles on delete set null,
  title text not null check (length(title) between 3 and 80),
  description text not null default '' check (length(description) <= 600),
  sport public.sport_id not null,
  unit public.challenge_unit not null,
  goal numeric(8, 2) not null check (goal between 1 and 5000),
  community_goal numeric(12, 2) not null check (community_goal > 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at and ends_at < starts_at + interval '100 days')
);
create index on public.challenges (community_id, ends_at desc);
create index on public.challenges (created_by);
create table public.challenge_participants (
  challenge_id uuid not null references public.challenges on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key (challenge_id, user_id)
);
create index on public.challenge_participants (user_id);

/* ---------- Events ---------- */

create table public.events (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities on delete cascade,
  created_by uuid references public.profiles on delete set null,
  name text not null check (length(name) between 3 and 100),
  sport public.sport_id not null,
  city public.city_id not null,
  neighborhood text not null check (length(neighborhood) between 1 and 60),
  venue text not null check (length(venue) between 1 and 120),
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  checkin_radius_m int not null default 300 check (checkin_radius_m between 50 and 2000),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  distance text check (length(distance) <= 40),
  -- Null: every level.
  level public.level,
  description text not null check (length(description) between 1 and 2000),
  rules text[] not null default '{}' check (cardinality(rules) <= 12 and app.are_short(rules, 200)),
  kit text[] not null default '{}' check (cardinality(kit) <= 12 and app.are_short(kit, 120)),
  capacity int not null check (capacity between 2 and 10000),
  going_count int not null default 0 check (going_count >= 0),
  featured boolean not null default false,
  elevation_m int check (elevation_m between 0 and 9000),
  uphill boolean,
  state public.content_state not null default 'visible',
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  search text generated always as (app.plain(name || ' ' || venue || ' ' || neighborhood)) stored,
  check (ends_at > starts_at and ends_at < starts_at + interval '7 days'),
  check ((lat is null) = (lng is null)),
  check (going_count <= capacity)
);
create index on public.events (city, starts_at);
create index on public.events (starts_at);
create index on public.events (community_id);
create index on public.events (created_by);
create index on public.events using gin (search extensions.gin_trgm_ops);
alter table public.profiles add foreign key (goal_event_id)
  references public.events on delete set null;

create table public.event_lots (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete cascade,
  name text not null check (length(name) between 1 and 40),
  price_cents int not null check (price_cents = 0 or price_cents between 500 and 1000000),
  quantity int not null check (quantity > 0),
  -- Seats sold or reserved.
  taken int not null default 0 check (taken >= 0 and taken <= quantity),
  position int not null default 1
);
create index on public.event_lots (event_id, position);
create table public.event_orders (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events on delete restrict,
  lot_id uuid not null references public.event_lots on delete restrict,
  -- The order outlives the account: tax records have a legal term.
  user_id uuid references public.profiles on delete set null,
  price_cents int not null check (price_cents > 0),
  fee_cents int not null check (fee_cents >= 0 and fee_cents <= price_cents),
  state public.order_state not null default 'reserved',
  reserved_until timestamptz not null,
  stripe_session_id text unique,
  stripe_payment_intent_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.event_orders (event_id);
create index on public.event_orders (lot_id);
create index on public.event_orders (user_id);
create index on public.event_orders (reserved_until) where state = 'reserved';
create unique index on public.event_orders (event_id, user_id)
  where state in ('reserved', 'processing', 'paid');
create trigger touch before update on public.event_orders for each row execute function app.touch();
create table public.event_rsvps (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  lot_id uuid references public.event_lots on delete set null,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index on public.event_rsvps (user_id);
create index on public.event_rsvps (lot_id);
create table public.event_checkins (
  event_id uuid not null references public.events on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  method text not null check (method in ('qr', 'code', 'location')),
  -- Only the verdict: the position itself is never stored.
  location_ok boolean,
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index on public.event_checkins (user_id, created_at desc);
create table public.saved_events (
  user_id uuid not null references public.profiles on delete cascade,
  event_id uuid not null references public.events on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, event_id)
);
create index on public.saved_events (event_id);

/* ---------- Feed ---------- */

create table public.news (
  id uuid primary key default gen_random_uuid(),
  section text not null check (section in ('run', 'hyrox', 'market', 'science')),
  title text not null check (length(title) between 5 and 160),
  summary text not null check (length(summary) between 5 and 2000),
  source text not null check (length(source) between 2 and 80),
  url text not null check (url ~ '^https://[^\s]+$' and length(url) <= 500),
  minutes int not null check (minutes between 1 and 120),
  sport public.sport_id not null,
  published_at timestamptz not null,
  is_published boolean not null default false,
  created_by uuid references public.profiles on delete set null
);
create index on public.news (published_at desc) where is_published;
create index on public.news (created_by);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles on delete cascade,
  type public.post_type not null,
  text text check (length(text) between 1 and 2000),
  title text check (length(title) between 1 and 120),
  sport public.sport_id,
  images text[] not null default '{}' check (cardinality(images) <= 4),
  activity_id uuid references public.activities on delete cascade,
  event_id uuid references public.events on delete cascade,
  community_id uuid references public.communities on delete cascade,
  challenge_id uuid references public.challenges on delete set null,
  news_id uuid references public.news on delete cascade,
  with_ids uuid[] not null default '{}' check (cardinality(with_ids) <= 4),
  points int,
  visibility public.visibility not null default 'public',
  state public.content_state not null default 'visible',
  kudos_count int not null default 0 check (kudos_count >= 0),
  comment_count int not null default 0 check (comment_count >= 0),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  search text generated always as (app.plain(coalesce(title, '') || ' ' || coalesce(text, ''))) stored,
  check (app.are_images(images, author_id)),
  check (type <> 'workout' or activity_id is not null),
  check (type <> 'achievement' or (title is not null and sport is not null)),
  check (type <> 'checkin' or (event_id is not null and points is not null)),
  check (type <> 'photo' or (sport is not null and (cardinality(images) > 0 or text is not null))),
  check (type <> 'news' or news_id is not null),
  check (type <> 'community' or (community_id is not null and title is not null))
);
create index on public.posts (created_at desc, id desc) where state = 'visible';
create index on public.posts (author_id, created_at desc);
create unique index on public.posts (activity_id);
create unique index on public.posts (author_id, event_id) where type = 'checkin';
create index on public.posts (event_id);
create index on public.posts (community_id, created_at desc);
create index on public.posts (challenge_id);
create index on public.posts (news_id);
create index on public.posts using gin (search extensions.gin_trgm_ops);

create table public.post_kudos (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  reaction text check (reaction in ('🔥', '💪', '👏', '⚡')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index on public.post_kudos (user_id);
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts on delete cascade,
  author_id uuid not null references public.profiles on delete cascade,
  reply_to_id uuid references public.comments on delete set null,
  text text not null check (length(text) between 1 and 1000),
  likes_count int not null default 0 check (likes_count >= 0),
  state public.content_state not null default 'visible',
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index on public.comments (post_id, created_at);
create index on public.comments (author_id);
create index on public.comments (reply_to_id);
create table public.comment_likes (
  comment_id uuid not null references public.comments on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  primary key (comment_id, user_id)
);
create index on public.comment_likes (user_id);
create table public.saved_posts (
  user_id uuid not null references public.profiles on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index on public.saved_posts (post_id);
create table public.hidden_posts (
  user_id uuid not null references public.profiles on delete cascade,
  post_id uuid not null references public.posts on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index on public.hidden_posts (post_id);
create table public.story_frames (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  sport public.sport_id not null,
  text text not null default '' check (length(text) <= 280),
  photo text,
  gradient text check (gradient in ('blue', 'night', 'graphite', 'ink')),
  state public.content_state not null default 'visible',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  check (app.is_image(photo, user_id))
);
create index on public.story_frames (user_id, created_at);
create index on public.story_frames (expires_at);
create table public.story_views (
  frame_id uuid not null references public.story_frames on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (frame_id, user_id)
);
create index on public.story_views (user_id);

/* ---------- Conversations ---------- */

create table public.threads (
  id uuid primary key default gen_random_uuid(),
  community_id uuid unique references public.communities on delete cascade,
  -- Both ids in order, so two people have a single conversation.
  direct_key text unique,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  check ((community_id is null) <> (direct_key is null))
);
create table public.thread_members (
  thread_id uuid not null references public.threads on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  -- Pending: a message from someone who is not a connection yet.
  state public.member_state not null default 'active',
  last_read_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (thread_id, user_id)
);
create index on public.thread_members (user_id);
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads on delete cascade,
  author_id uuid not null references public.profiles on delete cascade,
  text text not null default '' check (length(text) <= 2000),
  attachment_kind text check (attachment_kind in ('activity', 'event', 'post', 'community')),
  attachment_id uuid,
  state public.content_state not null default 'visible',
  created_at timestamptz not null default now(),
  check ((attachment_kind is null) = (attachment_id is null)),
  check (text <> '' or attachment_id is not null)
);
create index on public.messages (thread_id, created_at desc, id desc);
create index on public.messages (author_id);
create table public.message_reactions (
  message_id uuid not null references public.messages on delete cascade,
  user_id uuid not null references public.profiles on delete cascade,
  reaction text not null check (reaction in ('🔥', '💪', '👏', '⚡')),
  primary key (message_id, user_id)
);
create index on public.message_reactions (user_id);

/* ---------- System ---------- */

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind public.notification_kind not null,
  actor_id uuid references public.profiles on delete cascade,
  -- Everybody behind a grouped one ("Ana e mais 4").
  actor_ids uuid[] not null default '{}',
  text text not null check (length(text) between 1 and 300),
  href text not null check (href ~ '^/[a-z]' and length(href) <= 200),
  group_key text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index on public.notifications (user_id, created_at desc);
create index on public.notifications (actor_id);
create unique index on public.notifications (user_id, group_key) where read_at is null;
create table public.push_tokens (
  token text primary key check (length(token) <= 200),
  user_id uuid not null references public.profiles on delete cascade,
  platform text not null check (platform in ('ios', 'android', 'web')),
  updated_at timestamptz not null default now()
);
create index on public.push_tokens (user_id);
create table public.search_history (
  user_id uuid not null references public.profiles on delete cascade,
  query text not null check (length(query) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (user_id, query)
);
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles on delete set null,
  target public.report_target not null,
  target_id uuid not null,
  -- Who is responsible for the content, for the history of the moderation.
  subject_id uuid references public.profiles on delete set null,
  reason public.report_reason not null,
  details text check (length(details) <= 1000),
  -- What it said when it was reported: the author may erase it, the evidence stays.
  snapshot jsonb,
  state text not null default 'open' check (state in ('open', 'upheld', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, target, target_id)
);
create index on public.reports (target, target_id);
create index on public.reports (subject_id);
create index on public.reports (created_at) where state = 'open';
create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  moderator_id uuid references public.profiles on delete set null,
  subject_id uuid references public.profiles on delete set null,
  target public.report_target not null,
  target_id uuid not null,
  action text not null check (action in ('remove', 'restore', 'warn', 'suspend', 'reinstate', 'dismiss')),
  note text check (length(note) <= 1000),
  appeal text check (length(appeal) <= 1000),
  appealed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.moderation_actions (moderator_id);
create index on public.moderation_actions (subject_id, created_at desc);
create index on public.moderation_actions (target, target_id);
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  kind text not null check (kind in ('terms', 'privacy', 'health')),
  version text not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index on public.consents (user_id, kind, granted_at desc);
create unique index on public.consents (user_id, kind) where revoked_at is null;
-- Written only by verified webhooks.
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  provider text not null check (provider in ('stripe', 'app_store', 'play_store')),
  external_id text not null,
  status text not null,
  is_active boolean not null default false,
  plan text check (plan in ('monthly', 'yearly')),
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (provider, external_id)
);
create index on public.entitlements (user_id);
create trigger touch before update on public.entitlements for each row execute function app.touch();
create table public.payment_events (
  provider text not null,
  id text not null,
  type text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text,
  primary key (provider, id)
);
create table public.audit_log (
  id bigint generated always as identity primary key,
  -- No foreign key: the trail outlives the account.
  actor_id uuid,
  action text not null,
  target text,
  target_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.audit_log (created_at desc);
create table public.rate_limits (
  user_id uuid not null references public.profiles on delete cascade,
  action text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (user_id, action, window_start)
);
create index on public.rate_limits (window_start);
create table public.paywall_claims (
  user_id uuid not null references public.profiles on delete cascade,
  trigger text not null check (trigger in ('goal_race', 'first_recovery', 'challenge_done', 'pro_feature')),
  created_at timestamptz not null default now(),
  primary key (user_id, trigger)
);

/* ---------- Inside only ---------- */

create table app.staff (
  user_id uuid primary key references public.profiles on delete cascade,
  role text not null check (role in ('admin', 'moderator'))
);
create table app.settings (
  key text primary key,
  value jsonb not null
);
insert into app.settings values ('event_fee_percent', '10'), ('min_age', '18'), ('reports_to_hide', '3');
create table app.secrets (
  name text primary key,
  value bytea not null
);
insert into app.secrets values
  ('checkin', extensions.gen_random_bytes(32)),
  ('email_hash', extensions.gen_random_bytes(32));
-- E-mails (as a keyed hash) of people below the minimum age, until they reach it.
create table app.underage_attempts (
  email_hash bytea primary key,
  allowed_from date not null
);
alter table app.staff enable row level security;
alter table app.settings enable row level security;
alter table app.secrets enable row level security;
alter table app.underage_attempts enable row level security;

/* ---------- Health ---------- */

create table health.health_days (
  user_id uuid not null references public.profiles on delete cascade,
  day date not null,
  source public.device_id not null,
  recovery int check (recovery between 0 and 100),
  is_estimated boolean not null default false,
  sleep_hours numeric(4, 2) check (sleep_hours between 0 and 24),
  sleep_quality int check (sleep_quality between 0 and 100),
  hrv int check (hrv between 1 and 400),
  resting_hr int check (resting_hr between 20 and 200),
  strain numeric(4, 1) check (strain between 0 and 21),
  primary key (user_id, day, source)
);
create table health.device_connections (
  user_id uuid not null references public.profiles on delete cascade,
  device public.device_id not null,
  external_user_id text,
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, device)
);
-- Encrypted by the server before it gets here.
create table health.device_tokens (
  user_id uuid not null,
  device public.device_id not null,
  access_token bytea not null,
  refresh_token bytea,
  expires_at timestamptz,
  primary key (user_id, device),
  foreign key (user_id, device) references health.device_connections on delete cascade
);
alter table health.health_days enable row level security;
alter table health.device_connections enable row level security;
alter table health.device_tokens enable row level security;
grant all on all tables in schema health to service_role;
