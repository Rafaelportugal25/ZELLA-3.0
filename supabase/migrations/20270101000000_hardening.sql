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

/** What is left of a route for the others: nothing within 450 m of the middle of a circle. */
create function app.away_from_zones(person uuid, points jsonb) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_array(round(lat::numeric, 5), round(lng::numeric, 5)) order by n), '[]')
  from (select n, (point ->> 0)::double precision as lat, (point ->> 1)::double precision as lng
    from jsonb_array_elements(points) with ordinality x (point, n)) p
  where not exists (select from public.route_zones z
    where z.user_id = person and app.metres_between(p.lat, p.lng, z.lat, z.lng) <= 450);
$$;

/**
 * The circle has 450 m and its middle is up to 200 m from the place. A new one also leaves the routes
 * that are already there: one of them may have passed in front of the door.
 */
create function app.hide_place(person uuid, at_lat double precision, at_lng double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare far double precision := 200 * sqrt(random()); turn double precision := 2 * pi() * random();
begin
  -- 250 and not 200: the satellite never gives the same point twice.
  if exists (select from public.route_zones z
    where z.user_id = person and app.metres_between(at_lat, at_lng, z.lat, z.lng) <= 250) then return; end if;
  insert into public.route_zones (user_id, lat, lng) values (person,
    greatest(-90, least(90, at_lat + far * cos(turn) / 111320)),
    greatest(-180, least(180, at_lng + far * sin(turn) / (111320 * greatest(cos(radians(at_lat)), 0.01)))));
  update public.activity_routes r set shared_points = app.away_from_zones(person, r.shared_points)
  from public.activities a where a.id = r.activity_id and a.user_id = person;
end $$;

/** Hides both ends, and gives the route that the others see. */
create function app.hide_places(person uuid, points jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare place jsonb;
begin
  foreach place in array array[points -> 0, points -> -1] loop
    perform app.hide_place(person, (place ->> 0)::double precision, (place ->> 1)::double precision);
  end loop;
  return app.away_from_zones(person, points);
end $$;
revoke execute on function app.away_from_zones(uuid, jsonb), app.hide_place(uuid, double precision, double precision),
  app.hide_places(uuid, jsonb) from public, anon, authenticated;

-- The ones that are already there. Each new circle also closes the ones before it.
do $$ declare r record; begin
  for r in select x.activity_id, x.points, a.user_id from public.activity_routes x
    join public.activities a on a.id = x.activity_id order by a.created_at
  loop
    update public.activity_routes set shared_points = app.hide_places(r.user_id, r.points) where activity_id = r.activity_id;
  end loop;
end $$;

/** Home, work, school: a place that the person passes by, and where no workout begins or ends. */
create function rpc.hide_here(lat double precision, lng double precision) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  -- "NaN" is greater than every number.
  if lat is null or lng is null or not (lat between -90 and 90 and lng between -180 and 180) then perform app.fail('invalid'); end if;
  perform app.hit('hide_here', 10, '1 day');
  perform app.lock_person(me);
  perform app.hide_place(me, lat, lng);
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

/* ---------- Leaving everywhere is leaving now ---------- */

-- A key of access lives for an hour, also after "sair de todos os aparelhos". The one of a session
-- that ended is not listened to any more.
create function app.has_left() returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.jwt() ->> 'session_id' is not null
    and not exists (select from auth.sessions s where s.id = (auth.jwt() ->> 'session_id')::uuid and s.user_id = auth.uid());
$$;
revoke execute on function app.has_left() from public, anon, authenticated;
CREATE OR REPLACE FUNCTION app.require_me()
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare me public.profiles;
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if app.session_problem() is not null then perform app.fail(app.session_problem()); end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then perform app.fail('signed_out'); end if;
  if not me.onboarded or not app.age_ok(me.id)
    or (me.status = 'suspended' and coalesce(me.suspended_until, 'infinity') > now())
  then perform app.fail('not_allowed'); end if;
  return me.id;
end $function$;
CREATE OR REPLACE FUNCTION app.scope(looks_around boolean DEFAULT true)
 RETURNS app.viewer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v app.viewer;
begin
  v.id := auth.uid();
  if v.id is null then raise exception 'signed_out' using errcode = 'P0001'; end if;
  if app.session_problem() is not null then raise exception '%', app.session_problem() using errcode = 'P0001'; end if;
  if looks_around and not app.is_adult() then
    raise exception 'not_allowed' using errcode = 'P0001';
  end if;
  v.connected := array(select case when low_id = v.id then high_id else low_id end
    from public.connections where v.id in (low_id, high_id) and accepted_at is not null);
  v.following := array(select followed_id from public.follows where follower_id = v.id);
  v.hidden := array(select blocked_id from public.blocks where blocker_id = v.id
    union select blocker_id from public.blocks where blocked_id = v.id);
  v.muted := array(select muted_id from public.mutes where user_id = v.id);
  return v;
end $function$;

/* ---------- Keys of the watches ---------- */

-- A closed key says whose it is, so the ones to give back need to know it too. The line goes away
-- when the maker takes the key back, or after three tries.
alter table health.revocations add column owner uuid;
create or replace function app.queue_revocation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into health.revocations (owner, device, access_token, refresh_token)
  values (old.user_id, old.device, old.access_token, old.refresh_token);
  perform app.call_function('wearables');
  return old;
end $$;
CREATE OR REPLACE FUNCTION app.health_keep(person uuid, what device_id, access_ text, refresh_ text, expires timestamp with time zone, version text, claim timestamp with time zone)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform app.lock_person(person);
  if version is not null then
    perform app.allow_devices(person, version);
    insert into health.device_connections (user_id, device, claimed_until) values (person, what, now() + interval '5 minutes')
    on conflict on constraint device_connections_pkey do update set is_broken = false, failures = 0, claimed_until = excluded.claimed_until, next_sync_at = now();
  end if;
  -- Disconnected, or connected again, meanwhile: the new key goes back to the maker.
  if not exists (select from health.device_connections c where c.user_id = person and c.device = what
    and (version is not null or c.claimed_until = claim)) then
    insert into health.revocations (owner, device, access_token, refresh_token) values (person, what, decode(access_, 'base64'), decode(refresh_, 'base64'));
    return;
  end if;
  insert into health.device_tokens as t (user_id, device, access_token, refresh_token, expires_at)
  values (person, what, decode(access_, 'base64'), decode(refresh_, 'base64'), expires)
  on conflict on constraint device_tokens_pkey do update set access_token = excluded.access_token,
    refresh_token = coalesce(excluded.refresh_token, t.refresh_token), expires_at = excluded.expires_at;
end $function$;
CREATE OR REPLACE FUNCTION app.health_revocations(done bigint[], again bigint[])
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- After three tries the key is let go: by then it has expired, or the maker is gone.
  delete from health.revocations r where r.id = any (done) or (r.id = any (again) and r.tries >= 3);
  with due as (select r.id from health.revocations r where r.try_at <= now() and cardinality(done) + cardinality(again) = 0 order by r.id limit 20 for update skip locked),
  taken as (update health.revocations r set tries = r.tries + 1, try_at = now() + interval '6 hours' from due where r.id = due.id returning r.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'person', owner, 'device', device, 'access', encode(access_token, 'base64'),
    'refresh', encode(refresh_token, 'base64'))), '[]') from taken;
$function$;

/* ---------- Second factor, for everybody ---------- */

-- What stops an open session from being used: it ended, or the person protects the account with a
-- second factor and this session only showed the password.
create function app.session_problem() returns text
language sql stable security definer set search_path = '' as $$
  select case
    when auth.uid() is null then null
    when app.has_left() then 'signed_out'
    when coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2'
      and exists (select from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') then 'needs_code'
  end;
$$;
create function app.is_whole_session() returns boolean
language sql stable security definer set search_path = '' as $$ select app.session_problem() is null $$;
revoke execute on function app.session_problem(), app.is_whole_session() from public, anon;
grant execute on function app.session_problem(), app.is_whole_session() to authenticated, service_role;

-- For the functions of the server, which know who is asking by the key alone.
create function rpc.check_session() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if app.session_problem() is not null then perform app.fail(app.session_problem()); end if;
end $$;

-- Asked before every request of the API, whatever it reads or runs.
create function app.before_request() returns void
language plpgsql stable set search_path = '' as $$
declare problem text;
begin
  if current_user <> 'authenticated' then return; end if;
  problem := app.session_problem();
  if problem is not null then raise exception '%', problem using errcode = 'P0001'; end if;
end $$;
revoke execute on function app.before_request() from public;
grant execute on function app.before_request() to anon, authenticated, service_role;
grant usage on schema app to anon;
alter role authenticator set pgrst.db_pre_request = 'app.before_request';
notify pgrst, 'reload config';

-- And in every table, for what does not come through the API: files and live channels.
do $$ declare t record; begin
  for t in select n.nspname, c.relname from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where c.relkind in ('r', 'p') and (n.nspname = 'public' or (n.nspname, c.relname) in (('storage', 'objects'), ('realtime', 'messages')))
  loop
    execute format('create policy "only a whole session" on %I.%I as restrictive to authenticated using ((select app.is_whole_session())) with check ((select app.is_whole_session()))',
      t.nspname, t.relname);
  end loop;
end $$;

/* ---------- The copy of my data ---------- */

-- Everything about the person in one answer: an open phone, or a stolen key of access, is not
-- enough to take it. The wrong tries are answers and not errors, so that they stay counted.
alter function rpc.export_data() set schema app;
revoke execute on function app.export_data() from public, anon, authenticated;
create function rpc.export_data(password text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  secret text;
begin
  if me is null then perform app.fail('signed_out'); end if;
  begin
    perform app.hit('guess', 5, interval '1 hour');
  exception when raise_exception then
    return jsonb_build_object('error', 'rate_limited');
  end;
  select nullif(u.encrypted_password, '') into secret from auth.users u where u.id = me;
  -- Without a password (Apple, Google), the entry itself has to be recent.
  if (secret is not null and extensions.crypt(coalesce(password, ''), secret) is distinct from secret)
    or (secret is null and not exists (select from auth.sessions s
      where s.id = (auth.jwt() ->> 'session_id')::uuid and s.created_at > now() - interval '10 minutes'))
  then return jsonb_build_object('error', 'invalid_credentials'); end if;
  return app.export_data();
end $$;

select app.expose();
