-- What the attack of 28/12 found in the database. See security/02-ACHADOS.md.

/* ---------- Where a shared route is not drawn ---------- */

-- A cut of 200 m around the door draws a circle, and the middle of a circle is easy to find: three
-- routes gave the home with an error of 2 m. Now the middle is moved by chance, once per place, and
-- the same place keeps the same circle, so more routes tell nothing new.
create table public.route_zones (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now()
);
create index on public.route_zones (user_id);
alter table public.route_zones enable row level security;
revoke all on public.route_zones from anon, authenticated;

/** The circle has 450 m and its middle is up to 200 m from the door. */
create function app.hide_places(person uuid, points jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare place jsonb; at_lat double precision; at_lng double precision; far double precision; turn double precision;
begin
  foreach place in array array[points -> 0, points -> -1] loop
    at_lat := (place ->> 0)::double precision;
    at_lng := (place ->> 1)::double precision;
    -- 250 and not 200: the satellite never gives the same point twice.
    continue when exists (select from public.route_zones z
      where z.user_id = person and app.metres_between(at_lat, at_lng, z.lat, z.lng) <= 250);
    far := 200 * sqrt(random());
    turn := 2 * pi() * random();
    insert into public.route_zones (user_id, lat, lng) values (person,
      greatest(-90, least(90, at_lat + far * cos(turn) / 111320)),
      greatest(-180, least(180, at_lng + far * sin(turn) / (111320 * greatest(cos(radians(at_lat)), 0.01)))));
  end loop;
  return (
    select coalesce(jsonb_agg(jsonb_build_array(round(lat::numeric, 5), round(lng::numeric, 5)) order by n), '[]')
    from (select n, (point ->> 0)::double precision as lat, (point ->> 1)::double precision as lng
      from jsonb_array_elements(points) with ordinality x (point, n)) p
    where not exists (select from public.route_zones z
      where z.user_id = person and app.metres_between(p.lat, p.lng, z.lat, z.lng) <= 450)
  );
end $$;
revoke execute on function app.hide_places(uuid, jsonb) from public, anon, authenticated;

-- The ones that are already there, from the first to the last.
do $$ declare r record; begin
  for r in select x.activity_id, x.points, a.user_id from public.activity_routes x
    join public.activities a on a.id = x.activity_id order by a.created_at
  loop
    update public.activity_routes set shared_points = app.hide_places(r.user_id, r.points) where activity_id = r.activity_id;
  end loop;
end $$;

create or replace function rpc.save_route(activity uuid, points jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not exists (select from public.activities a where a.id = activity and a.user_id = me and a.source = 'live') then
    perform app.fail('not_allowed');
  end if;
  if points is null or jsonb_typeof(points) <> 'array' or jsonb_array_length(points) not between 2 and 20000
    or pg_column_size(points) > 1000000
    or exists (select from jsonb_array_elements(points) p where jsonb_typeof(p) <> 'array'
      or jsonb_typeof(p -> 0) is distinct from 'number' or jsonb_typeof(p -> 1) is distinct from 'number'
      or (p ->> 0)::numeric not between -90 and 90 or (p ->> 1)::numeric not between -180 and 180)
  then perform app.fail('invalid'); end if;
  if exists (select from public.activity_routes r where r.activity_id = activity) then return; end if;
  perform app.lock_person(me);
  insert into public.activity_routes (activity_id, points, shared_points)
  values (activity, points, app.hide_places(me, points)) on conflict do nothing;
end $$;
drop function app.trim_route(jsonb, double precision);

-- They say where the person lives, so they are in the copy of the data and leave with the account.
CREATE OR REPLACE FUNCTION rpc.export_data()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me uuid := auth.uid(); result jsonb; t record; rows_ jsonb;
begin
  if me is null then perform app.fail('signed_out'); end if;
  perform app.hit('export', 5, '1 day');
  result := jsonb_build_object('exported_at', now(),
    'account', (select jsonb_build_object('email', email, 'created_at', created_at, 'last_sign_in_at', last_sign_in_at)
      from auth.users where id = me),
    'birth_date', (select birth_date from public.profile_private where id = me));
  for t in select * from (values
    ('public', 'profiles', 'id'), ('public', 'user_prefs', 'user_id'), ('public', 'profile_visibility', 'user_id'),
    ('public', 'personal_records', 'user_id'), ('public', 'resume_items', 'user_id'),
    ('public', 'recommendations', 'user_id'), ('public', 'user_medals', 'user_id'),
    ('public', 'follows', 'follower_id'), ('public', 'mutes', 'user_id'), ('public', 'blocks', 'blocker_id'),
    ('public', 'activities', 'user_id'), ('public', 'xp_entries', 'user_id'), ('public', 'plan_days', 'user_id'),
    ('public', 'coach_messages', 'user_id'), ('public', 'communities', 'founder_id'),
    ('public', 'community_members', 'user_id'), ('public', 'challenge_participants', 'user_id'),
    ('public', 'event_rsvps', 'user_id'), ('public', 'event_checkins', 'user_id'), ('public', 'event_orders', 'user_id'),
    ('public', 'saved_events', 'user_id'), ('public', 'posts', 'author_id'), ('public', 'post_kudos', 'user_id'),
    ('public', 'comments', 'author_id'), ('public', 'comment_likes', 'user_id'), ('public', 'saved_posts', 'user_id'), ('public', 'route_zones', 'user_id'),
    ('public', 'story_frames', 'user_id'), ('public', 'messages', 'author_id'),
    ('public', 'message_reactions', 'user_id'), ('public', 'notifications', 'user_id'),
    ('public', 'search_history', 'user_id'), ('public', 'consents', 'user_id'), ('public', 'entitlements', 'user_id'),
    ('public', 'daily_points', 'user_id'), ('public', 'coach_changes', 'user_id'), ('public', 'hidden_posts', 'user_id'),
    ('public', 'paywall_claims', 'user_id'), ('public', 'story_views', 'user_id'), ('public', 'thread_members', 'user_id'),
    ('public', 'events', 'created_by'), ('public', 'challenges', 'created_by'),
    ('app', 'checkouts', 'user_id'), ('app', 'customers', 'user_id'), ('app', 'coach_usage', 'user_id'), ('app', 'sellers', 'user_id'), ('health', 'device_connections', 'user_id'), ('health', 'health_days', 'user_id')) x (space, name, owner)
  loop
    -- The names come from the list above, never from the person.
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from (select * from %I.%I where %I = $1 limit 50000) x',
      t.space, t.name, t.owner) into rows_ using me;
    result := result || jsonb_build_object(t.name, rows_);
  end loop;
  return result || jsonb_build_object(
    'connections', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.connections c where me in (low_id, high_id)),
    'activity_routes', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.activity_routes r
      join public.activities a on a.id = r.activity_id where a.user_id = me),
    'recommendations_i_wrote', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.recommendations r where r.author_id = me),
    -- Which phone receives the notices, without the address of it.
    'push_tokens', (select coalesce(jsonb_agg(jsonb_build_object('platform', platform, 'updated_at', updated_at)), '[]')
      from public.push_tokens where user_id = me),
    'decisions_about_me', rpc.my_decisions(),
    'reports_i_made', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'reason', reason,
      'details', details, 'created_at', created_at)), '[]') from public.reports where reporter_id = me));
end $function$;

/* ---------- A workout without a duration ---------- */

CREATE OR REPLACE FUNCTION rpc.publish_activity(id uuid, input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := app.require_me();
  known public.activities;
  new_ public.activities;
  other public.activities;
  post uuid;
  beaten text;
  done uuid[];
  xp int := 0;
begin
  perform app.lock_person(me);
  select * into known from public.activities a where a.id = publish_activity.id;
  if known.id is not null then
    if known.user_id <> me then perform app.fail('not_allowed'); end if;
    return jsonb_build_object('activity_id', known.id,
      'post_id', (select p.id from public.posts p where p.activity_id = known.id),
      'communities', 0, 'completed', '[]'::jsonb, 'xp', 0);
  end if;
  perform app.hit('activity', 30, '1 day');

  new_.id := publish_activity.id;
  new_.user_id := me;
  new_.sport := (input ->> 'sport')::public.sport_id;
  new_.title := trim(input ->> 'title');
  new_.description := nullif(trim(input ->> 'description'), '');
  new_.started_at := (input ->> 'startedAt')::timestamptz;
  new_.duration_sec := (input ->> 'durationSec')::int;
  new_.distance_km := (input ->> 'distanceKm')::numeric;
  new_.steps := (input ->> 'steps')::numeric::int;
  new_.elevation_m := (input ->> 'elevationM')::numeric::int;
  new_.avg_hr := (input ->> 'avgHr')::numeric::int;
  new_.max_hr := (input ->> 'maxHr')::numeric::int;
  new_.calories := (input ->> 'calories')::numeric::int;
  new_.sets := (input ->> 'sets')::numeric::int;
  new_.volume_kg := (input ->> 'volumeKg')::numeric::int;
  new_.matches := (input ->> 'matches')::numeric::int;
  new_.stations := (input ->> 'stations')::numeric::int;
  new_.neighborhood := coalesce(input ->> 'neighborhood', '');
  new_.photos := array(select jsonb_array_elements_text(coalesce(input -> 'photos', '[]')));
  new_.visibility := (input ->> 'visibility')::public.visibility;
  -- Only an import made by the server is from a watch.
  new_.source := case when input ->> 'source' = 'live' then 'live' else 'manual' end::public.activity_source;
  new_.created_at := now();

  -- Without a duration the search for a free hour below never ended, and held the database.
  if new_.started_at is null or not isfinite(new_.started_at) or new_.duration_sec is null
    or new_.duration_sec not between 1 and 86400
  then perform app.fail('invalid'); end if;
  if new_.started_at < now() - interval '1 year'
    or new_.started_at + make_interval(secs => new_.duration_sec) > now() + interval '10 minutes'
    or new_.distance_km / (new_.duration_sec / 3600.0) > app.max_kmh(new_.sport)
    -- Nobody takes more than five steps in a second.
    or new_.steps > new_.duration_sec * 5
  then perform app.fail('implausible'); end if;

  -- The time of a workout typed by hand is a guess: it moves to right before the one in the way.
  -- An hour that the person chose stays.
  loop
    new_.ended_at := new_.started_at + make_interval(secs => new_.duration_sec);
    select * into other from public.activities a
    where a.user_id = me and tstzrange(a.started_at, a.ended_at) && tstzrange(new_.started_at, new_.ended_at)
    order by a.started_at limit 1;
    exit when other.id is null;
    if new_.source <> 'manual' or (input ->> 'isExact')::boolean is true or app.local_day(other.started_at - make_interval(secs => new_.duration_sec))
      <> app.local_day((input ->> 'startedAt')::timestamptz)
    then perform app.fail('overlap'); end if;
    new_.started_at := other.started_at - make_interval(secs => new_.duration_sec);
  end loop;
  insert into public.activities select new_.*;

  beaten := app.settle_records(me, new_.id);
  if beaten is not null then
    update public.activities a set record_label = beaten where a.id = new_.id;
  end if;
  if new_.visibility <> 'private' then
    insert into public.posts (author_id, type, activity_id, text, visibility)
    values (me, 'workout', new_.id, new_.description, new_.visibility) returning posts.id into post;
  end if;
  -- Two workouts a day give XP, and only the ones with at least 10 minutes.
  if new_.duration_sec >= 600 and (
    -- One that was erased gives its place back.
    select count(*) from (select from public.xp_entries x where x.user_id = me and x.reason = 'workout'
      and x.created_at >= app.local_day(now())::timestamp at time zone 'America/Sao_Paulo'
      group by x.source_id having sum(x.amount) > 0) paid
  ) < 2 then
    perform app.set_xp(me, 'workout', new_.id::text, true);
    xp := app.xp_amount('workout');
  end if;
  perform app.settle_streak(me);
  done := app.settle_challenges(me);
  perform app.settle_medals(me);
  return jsonb_build_object('activity_id', new_.id, 'post_id', post,
    'communities', (select count(*) from public.community_members m
      where m.user_id = me and m.state = 'active'),
    'completed', to_jsonb(done), 'xp', xp);
end $function$;

select app.expose();
