/* Everything that changes more than one thing. Each function is one transaction, checks who is
   calling and may be called twice with the same id without repeating the effect. */

/* ---------- Account ---------- */

create function app.age(birth date) returns int
language sql stable set search_path = '' as $$
  select extract(year from age(app.local_day(now()), birth))::int;
$$;
create function app.email_hash(email text) returns bytea
language sql stable security definer set search_path = '' as $$
  select extensions.hmac(convert_to(lower(trim(email)), 'utf8'), value, 'sha256')
  from app.secrets where name = 'email_hash';
$$;
create function app.read_birth_date(value text) returns date
language plpgsql stable set search_path = '' as $$
begin
  if value !~ '^\d{4}-\d{2}-\d{2}$' then return null; end if;
  return value::date;
exception when others then return null;
end $$;

-- Auth hook: refuses who is under age before the account exists, and remembers it, so trying again
-- with another date does not work.
create function app.before_user_created(event jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  person jsonb := event -> 'user';
  hash bytea := app.email_hash(person ->> 'email');
  provider text := person -> 'app_metadata' ->> 'provider';
  birth date := app.read_birth_date(person -> 'user_metadata' ->> 'birth_date');
  min_age int := (app.setting('min_age'))::int;
begin
  delete from app.underage_attempts where allowed_from <= app.local_day(now());
  if exists (select from app.underage_attempts where email_hash = hash) then
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'underage'));
  end if;
  -- Google and Apple do not tell the date: the onboarding asks for it.
  if birth is null and coalesce(provider, 'email') = 'email' then
    return jsonb_build_object('error', jsonb_build_object('http_code', 400, 'message', 'birth_date'));
  end if;
  if birth is not null and app.age(birth) < min_age then
    -- One day: nobody proved to own this address, so a longer one would let anybody lock out
    -- somebody else. After the address is confirmed, set_birth_date closes the account for good.
    insert into app.underage_attempts values (hash, app.local_day(now()) + 1) on conflict do nothing;
    return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'underage'));
  end if;
  return '{}';
end $$;
revoke execute on function app.before_user_created(jsonb) from public, anon, authenticated;
grant usage on schema app to supabase_auth_admin;
grant execute on function app.before_user_created(jsonb) to supabase_auth_admin;

create function app.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  birth date := app.read_birth_date(new.raw_user_meta_data ->> 'birth_date');
  name text := left(trim(regexp_replace(coalesce(new.raw_user_meta_data ->> 'name',
    new.raw_user_meta_data ->> 'full_name', ''), '\s+', ' ', 'g')), 80);
begin
  -- The hook already refused it; this holds even if the hook is turned off.
  if birth is not null and app.age(birth) < (app.setting('min_age'))::int then
    perform app.fail('underage');
  end if;
  insert into public.profiles (id, name)
  values (new.id, case when length(name) >= 2 then name else 'Atleta' end);
  insert into public.profile_private (id, birth_date) values (new.id, birth);
  insert into public.user_prefs (user_id) values (new.id);
  if new.raw_user_meta_data ->> 'terms_version' is not null then
    insert into public.consents (user_id, kind, version)
    select new.id, kind, left(new.raw_user_meta_data ->> 'terms_version', 20)
    from unnest(array['terms', 'privacy']) kind;
  end if;
  return new;
end $$;
create trigger create_profile after insert on auth.users
  for each row execute function app.create_profile();

-- For who came through Google or Apple. The date is told once.
create function rpc.set_birth_date(birth_date date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if birth_date is null or birth_date < '1900-01-01' or birth_date > app.local_day(now()) then
    perform app.fail('invalid');
  end if;
  update public.profile_private p set birth_date = set_birth_date.birth_date
  where p.id = auth.uid() and p.birth_date is null;
  if not found then perform app.fail('not_allowed'); end if;
  if app.age(birth_date) < (app.setting('min_age'))::int then
    -- Kept, not raised: an error would undo it and allow another date.
    update public.profiles set status = 'underage' where id = auth.uid();
  end if;
end $$;

create function rpc.complete_onboarding() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if not exists (
    select from public.profiles p join public.profile_private v using (id)
    where p.id = auth.uid() and p.status = 'active' and v.birth_date is not null
      and app.age(v.birth_date) >= (app.setting('min_age'))::int
      and p.city is not null and p.neighborhood is not null and p.level is not null
      and cardinality(p.sports) > 0 and cardinality(p.times) > 0
  ) then perform app.fail('incomplete'); end if;
  update public.profiles set onboarded = true where id = auth.uid();
end $$;

create function rpc.set_section_visibility(sections jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  insert into public.profile_visibility (user_id, section, visibility)
  select auth.uid(), key::public.profile_section, value::public.visibility
  from jsonb_each_text(sections)
  on conflict (user_id, section) do update set visibility = excluded.visibility;
end $$;

create function rpc.set_prefs(theme text default null, units text default null,
  silenced public.notification_kind[] default null, show_message_text boolean default null)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  update public.user_prefs p set
    theme = coalesce(set_prefs.theme, p.theme), units = coalesce(set_prefs.units, p.units),
    silenced = coalesce(set_prefs.silenced, p.silenced),
    show_message_text = coalesce(set_prefs.show_message_text, p.show_message_text)
  where user_id = auth.uid();
end $$;

-- Only the kinds that exist, with the version of the text the person read.
create function rpc.set_consent(kind text, version text, granted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  update public.consents c set revoked_at = now()
  where c.user_id = auth.uid() and c.kind = set_consent.kind and c.revoked_at is null;
  if granted then
    insert into public.consents (user_id, kind, version) values (auth.uid(), kind, left(version, 20));
  elsif kind = 'health' then
    -- Taking the consent back erases the data.
    delete from health.health_days where user_id = auth.uid();
    delete from health.device_connections where user_id = auth.uid();
  end if;
end $$;

create function rpc.recommend(person uuid, body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not app.are_connected(me, person) or app.is_blocked(me, person) then
    perform app.fail('not_allowed');
  end if;
  if coalesce(trim(body), '') = '' then
    delete from public.recommendations where user_id = person and author_id = me;
    return;
  end if;
  perform app.hit('recommend', 20, '1 day');
  insert into public.recommendations (user_id, author_id, text) values (person, me, trim(body))
  on conflict (user_id, author_id) do update set text = excluded.text, created_at = now();
  perform app.notify(person, 'connection', me, 'recommend:' || me, 'escreveu uma recomendação para você',
    null, '/profile/me');
end $$;

/* ---------- Network ---------- */

create function rpc.request_connection(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); row public.connections;
begin
  if person = me or not app.can_see(person, 'public') then perform app.fail('not_found'); end if;
  select * into row from public.connections
  where low_id = least(me, person) and high_id = greatest(me, person) for update;
  if row.accepted_at is not null or row.requested_by = me then return; end if;
  if row.requested_by = person then
    -- Both asked: they are connected.
    update public.connections set accepted_at = now()
    where low_id = row.low_id and high_id = row.high_id;
    perform app.notify(person, 'connection', me, 'accepted:' || me, 'aceitou seu pedido de conexão',
      null, '/profile/' || me);
    return;
  end if;
  perform app.hit('connect', 60, '1 day');
  insert into public.connections (low_id, high_id, requested_by)
  values (least(me, person), greatest(me, person), me) on conflict do nothing;
  -- The other person asked at this very moment: this time their request is found.
  if not found then perform rpc.request_connection(person); return; end if;
  perform app.notify(person, 'connection', me, 'request:' || me, 'quer se conectar com você', null,
    '/people?tab=requests');
end $$;
create function rpc.answer_connection(person uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if accept then
    update public.connections set accepted_at = now()
    where low_id = least(me, person) and high_id = greatest(me, person)
      and requested_by = person and accepted_at is null;
    if not found then perform app.fail('not_found'); end if;
    insert into public.follows (follower_id, followed_id) values (me, person) on conflict do nothing;
    perform app.notify(person, 'connection', me, 'accepted:' || me, 'aceitou seu pedido de conexão',
      null, '/profile/' || me);
    -- What this person wrote before leaves the requests.
    update public.thread_members m set state = 'active' from public.threads t
    where t.id = m.thread_id and t.direct_key = least(me, person) || ':' || greatest(me, person);
  else
    delete from public.connections
    where low_id = least(me, person) and high_id = greatest(me, person)
      and requested_by = person and accepted_at is null;
  end if;
  delete from public.notifications where user_id = me and group_key = 'request:' || person;
end $$;
create function rpc.remove_connection(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  delete from public.connections where low_id = least(me, person) and high_id = greatest(me, person);
  perform app.unnotify(person, 'request:' || me, me);
end $$;
create function rpc.set_following(person uuid, follow boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not follow then
    delete from public.follows where follower_id = me and followed_id = person;
    return;
  end if;
  if person = me or not app.can_see(person, 'public') then perform app.fail('not_found'); end if;
  perform app.hit('follow', 200, '1 day');
  insert into public.follows (follower_id, followed_id) values (me, person) on conflict do nothing;
end $$;
create function rpc.block(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  -- Even a suspended person may protect themselves.
  if me is null then perform app.fail('signed_out'); end if;
  if person = me or not exists (select from public.profiles where id = person) then
    perform app.fail('not_found');
  end if;
  insert into public.blocks (blocker_id, blocked_id) values (me, person) on conflict do nothing;
  delete from public.connections where low_id = least(me, person) and high_id = greatest(me, person);
  delete from public.follows
  where (follower_id, followed_id) in ((me, person), (person, me));
  delete from public.recommendations where (user_id, author_id) in ((me, person), (person, me));
  -- And out of what I run. A paid seat needs a refund, so it stays until the event.
  delete from public.community_members m using public.communities c
  where c.id = m.community_id and c.founder_id = me and m.user_id = person;
  delete from public.event_rsvps r using public.events e
  where e.id = r.event_id and e.created_by = me and r.user_id = person and e.starts_at > now()
    and not exists (select from public.event_orders o where o.event_id = e.id and o.user_id = person
      and o.state in ('reserved', 'processing', 'paid', 'disputed'));
  delete from public.notifications n
  where (n.user_id = me and n.actor_id = person) or (n.user_id = person and n.actor_id = me);
end $$;
create function rpc.unblock(person uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = person;
$$;

/* ---------- Workouts ---------- */

create function app.max_kmh(sport public.sport_id) returns numeric
language sql immutable set search_path = '' as $$
  select case sport when 'swim' then 9 when 'cycling' then 80 when 'triathlon' then 60 else 25 end;
$$;

-- Workout, post, points, XP, records, challenges and medals, all or nothing.
create function rpc.publish_activity(id uuid, input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.require_me();
  known public.activities;
  new_ public.activities;
  other public.activities;
  post uuid;
  beaten text;
  done uuid[];
begin
  perform app.lock_person(me);
  select * into known from public.activities a where a.id = publish_activity.id;
  if known.id is not null then
    if known.user_id <> me then perform app.fail('not_allowed'); end if;
    return jsonb_build_object('activity_id', known.id,
      'post_id', (select p.id from public.posts p where p.activity_id = known.id),
      'communities', 0, 'completed', '[]'::jsonb);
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

  if new_.started_at < now() - interval '1 year'
    or new_.started_at + make_interval(secs => new_.duration_sec) > now() + interval '10 minutes'
    or new_.distance_km / (new_.duration_sec / 3600.0) > app.max_kmh(new_.sport)
  then perform app.fail('implausible'); end if;

  -- The time of a workout typed by hand is a guess: it moves to right before the one in the way.
  loop
    new_.ended_at := new_.started_at + make_interval(secs => new_.duration_sec);
    select * into other from public.activities a
    where a.user_id = me and tstzrange(a.started_at, a.ended_at) && tstzrange(new_.started_at, new_.ended_at)
    order by a.started_at limit 1;
    exit when other.id is null;
    if new_.source <> 'manual' or app.local_day(other.started_at - make_interval(secs => new_.duration_sec))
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
  ) < 2 then perform app.set_xp(me, 'workout', new_.id::text, true); end if;
  perform app.settle_streak(me);
  done := app.settle_challenges(me);
  perform app.settle_medals(me);
  return jsonb_build_object('activity_id', new_.id, 'post_id', post,
    'communities', (select count(*) from public.community_members m
      where m.user_id = me and m.state = 'active'),
    'completed', to_jsonb(done));
end $$;

create function rpc.delete_activity(id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  perform app.lock_person(me);
  delete from public.activities a where a.id = delete_activity.id and a.user_id = me;
  if not found then perform app.fail('not_found'); end if;
  perform app.set_xp(me, 'workout', delete_activity.id::text, false);
  perform app.settle_streak(me);
  perform app.settle_challenges(me);
  perform app.settle_records(me);
  perform app.settle_medals(me);
end $$;

/* ---------- Feed ---------- */

create function rpc.publish_post(id uuid, input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); owner uuid; kind text := input ->> 'type'; challenge uuid;
begin
  select author_id into owner from public.posts p where p.id = publish_post.id;
  if owner = me then return id; elsif owner is not null then perform app.fail('not_allowed'); end if;
  if kind is null or kind not in ('photo', 'achievement') then perform app.fail('invalid'); end if;
  challenge := (input ->> 'challengeId')::uuid;
  if challenge is not null and not exists (
    select from public.challenge_participants c
    where c.challenge_id = challenge and c.user_id = me and c.completed_at is not null
  ) then perform app.fail('not_allowed'); end if;
  if nullif(trim(input ->> 'text'), '') is null and nullif(trim(input ->> 'title'), '') is null
    and coalesce(jsonb_array_length(input -> 'images'), 0) = 0 then perform app.fail('invalid'); end if;
  perform app.hit('post', 20, '1 hour');
  insert into public.posts (id, author_id, type, sport, text, title, images, challenge_id)
  values (id, me, kind::public.post_type, (input ->> 'sport')::public.sport_id,
    nullif(trim(input ->> 'text'), ''), nullif(trim(input ->> 'title'), ''),
    array(select jsonb_array_elements_text(coalesce(input -> 'images', '[]'))), challenge);
  return id;
end $$;
create function rpc.edit_post(id uuid, body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if nullif(trim(body), '') is null and exists (select from public.posts p where p.id = edit_post.id
    and p.author_id = me and p.type in ('photo', 'achievement') and p.title is null and cardinality(p.images) = 0)
  then perform app.fail('invalid'); end if;
  update public.posts p set text = nullif(trim(body), ''), edited_at = now()
  where p.id = edit_post.id and p.author_id = me and p.state = 'visible';
  if not found then perform app.fail('not_found'); end if;
end $$;
create function rpc.delete_post(id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  delete from public.posts p where p.id = delete_post.id and p.author_id = me;
  if not found then perform app.fail('not_found'); end if;
end $$;
create function rpc.set_kudos(post uuid, give boolean, reaction text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.posts; was int;
begin
  if not app.can_see_post(post) then perform app.fail('not_found'); end if;
  select * into target from public.posts where id = post;
  if not give then
    delete from public.post_kudos k where k.post_id = post and k.user_id = me;
    perform app.unnotify(target.author_id, 'kudos:' || post, me);
    return;
  end if;
  perform app.hit('kudos', 300, '1 hour');
  update public.post_kudos k set reaction = set_kudos.reaction where k.post_id = post and k.user_id = me;
  if found then return; end if;
  insert into public.post_kudos (post_id, user_id, reaction) values (post, me, set_kudos.reaction)
  on conflict do nothing;
  get diagnostics was = row_count;
  if was = 1 then
    perform app.notify(target.author_id, 'kudos', me, 'kudos:' || post,
      'deu kudos ' || case target.type when 'workout' then 'no seu treino'
        when 'achievement' then 'na sua conquista' when 'checkin' then 'no seu check-in'
        else 'na sua publicação' end,
      'deram kudos ' || case target.type when 'workout' then 'no seu treino'
        when 'achievement' then 'na sua conquista' when 'checkin' then 'no seu check-in'
        else 'na sua publicação' end,
      '/post/' || post);
  end if;
end $$;
create function rpc.add_comment(id uuid, post uuid, body text, reply_to uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); owner uuid; answered uuid;
begin
  if exists (select from public.comments c where c.id = add_comment.id and c.author_id = me) then return; end if;
  if not app.can_see_post(post) then perform app.fail('not_found'); end if;
  if reply_to is not null then
    select c.author_id into answered from public.comments c where c.id = reply_to and c.post_id = post;
    if answered is null or app.is_blocked(me, answered) then perform app.fail('not_found'); end if;
  end if;
  perform app.hit('comment', 60, '1 hour');
  insert into public.comments (id, post_id, author_id, text, reply_to_id)
  values (id, post, me, trim(body), reply_to);
  select author_id into owner from public.posts p where p.id = post;
  perform app.notify(answered, 'comment', me, 'reply:' || post, 'respondeu ao seu comentário',
    'responderam ao seu comentário', '/post/' || post);
  if owner is distinct from answered then
    perform app.notify(owner, 'comment', me, 'comment:' || post, 'comentou na sua publicação',
      'comentaram na sua publicação', '/post/' || post);
  end if;
end $$;
create function rpc.edit_comment(id uuid, body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  update public.comments c set text = trim(body), edited_at = now()
  where c.id = edit_comment.id and c.author_id = me and c.state = 'visible' and app.can_see_post(c.post_id);
  if not found then perform app.fail('not_found'); end if;
end $$;
-- The author of the post may also clean up what is under it.
create function rpc.delete_comment(id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  delete from public.comments c where c.id = delete_comment.id and (c.author_id = me
    or exists (select from public.posts p where p.id = c.post_id and p.author_id = me));
  if not found then perform app.fail('not_found'); end if;
end $$;
create function rpc.set_comment_like(comment uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not on_ then
    delete from public.comment_likes where comment_id = comment and user_id = me;
    return;
  end if;
  if not exists (select from public.comments c where c.id = comment and c.state = 'visible'
    and app.can_see_post(c.post_id) and app.can_see(c.author_id, 'public'))
  then perform app.fail('not_found'); end if;
  perform app.hit('kudos', 300, '1 hour');
  insert into public.comment_likes (comment_id, user_id) values (comment, me) on conflict do nothing;
end $$;
create function rpc.add_story(id uuid, input jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if exists (select from public.story_frames s where s.id = add_story.id and s.user_id = me) then return; end if;
  perform app.hit('story', 30, '1 day');
  insert into public.story_frames (id, user_id, sport, text, photo, gradient)
  values (id, me, (input ->> 'sport')::public.sport_id, coalesce(trim(input ->> 'text'), ''),
    input ->> 'photo', input ->> 'gradient');
end $$;
create function rpc.remove_story(id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.story_frames s where s.id = remove_story.id and s.user_id = auth.uid();
$$;
create function rpc.mark_story_seen(person uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.story_views (frame_id, user_id)
  select s.id, auth.uid() from public.story_frames s
  where s.user_id = person and s.expires_at > now() and app.can_see(person, 'public')
  on conflict do nothing;
$$;

/* ---------- Communities ---------- */

create function rpc.create_community(id uuid, input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if exists (select from public.communities c where c.id = create_community.id and c.founder_id = me) then return id; end if;
  perform app.hit('community', 3, '1 day');
  perform app.lock_person(me);
  if not app.is_cover(nullif(input -> 'cover', 'null'), me) then perform app.fail('invalid'); end if;
  insert into public.communities (id, name, kind, sports, city, neighborhood, description, rules,
    is_private, founder_id, cover)
  values (id, trim(input ->> 'name'), input ->> 'kind',
    array(select jsonb_array_elements_text(input -> 'sports'))::public.sport_id[],
    (input ->> 'city')::public.city_id, input ->> 'neighborhood', trim(input ->> 'description'),
    array(select jsonb_array_elements_text(coalesce(input -> 'rules', '[]'))),
    coalesce((input ->> 'isPrivate')::boolean, false), me, nullif(input -> 'cover', 'null'));
  insert into public.threads (community_id) values (id);
  insert into public.community_members (community_id, user_id, role) values (id, me, 'founder');
  -- The first three give XP; the rest would only be a way to collect it.
  if (select count(*) from public.xp_entries x where x.user_id = me and x.reason = 'community') < 3 then
    perform app.set_xp(me, 'community', id::text, true);
  end if;
  perform app.settle_medals(me);
  return id;
end $$;
create function rpc.update_community(id uuid, input jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); was public.communities;
begin
  select * into was from public.communities c where c.id = update_community.id for update;
  if was.founder_id is distinct from me then perform app.fail('not_allowed'); end if;
  if not app.is_cover(nullif(input -> 'cover', 'null'), me) then perform app.fail('invalid'); end if;
  update public.communities c set name = trim(input ->> 'name'), kind = input ->> 'kind',
    sports = array(select jsonb_array_elements_text(input -> 'sports'))::public.sport_id[],
    city = (input ->> 'city')::public.city_id, neighborhood = input ->> 'neighborhood',
    description = trim(input ->> 'description'),
    rules = array(select jsonb_array_elements_text(coalesce(input -> 'rules', '[]'))),
    is_private = coalesce((input ->> 'isPrivate')::boolean, false),
    cover = nullif(input -> 'cover', 'null')
  where c.id = update_community.id;
  -- It opened its doors: whoever was waiting comes in.
  if was.is_private and not coalesce((input ->> 'isPrivate')::boolean, false) then
    update public.community_members m set state = 'active', joined_at = now()
    where m.community_id = update_community.id and m.state = 'pending';
  end if;
end $$;
create function rpc.set_member(community uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.communities;
begin
  perform app.lock_person(me);
  -- The counter writes to this row: a weaker lock would make two people wait for each other.
  select * into target from public.communities c where c.id = community for no key update;
  if target.id is null or not app.can_see_community(community) then perform app.fail('not_found'); end if;
  if not on_ then
    -- A founder cannot leave the community without an owner.
    if target.founder_id = me then perform app.fail('not_allowed'); end if;
    delete from public.community_members where community_id = community and user_id = me;
    perform app.settle_medals(me);
    return;
  end if;
  if app.is_blocked(me, target.founder_id) then perform app.fail('not_found'); end if;
  perform app.hit('join', 40, '1 day');
  insert into public.community_members (community_id, user_id, state)
  values (community, me, case when target.is_private then 'pending' else 'active' end::public.member_state)
  on conflict do nothing;
  if not found then return; end if;
  perform app.settle_medals(me);
  perform app.notify(target.founder_id, 'community', me, 'join:' || community,
    case when target.is_private then 'pediu para entrar em ' else 'entrou em ' end || target.name,
    case when target.is_private then 'pediram para entrar em ' else 'entraram em ' end || target.name,
    '/community/' || community);
end $$;
create function rpc.answer_member(community uuid, person uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_me();
  if app.role_in(community) is null or app.role_in(community) = 'member' then
    perform app.fail('not_allowed');
  end if;
  if accept then
    perform app.lock_person(person);
    update public.community_members set state = 'active', joined_at = now()
    where community_id = community and user_id = person and state = 'pending';
    if not found then perform app.fail('not_found'); end if;
    perform app.settle_medals(person);
    perform app.notify(person, 'community', null, 'welcome:' || community,
      'Você entrou em ' || (select name from public.communities where id = community), null,
      '/community/' || community);
  else
    -- Also takes out who is already in, but never the founder nor, by a moderator, another one.
    delete from public.community_members m where m.community_id = community and m.user_id = person
      and (m.role = 'member' or (m.role = 'moderator' and app.role_in(community) = 'founder'));
    if not found then perform app.fail('not_allowed'); end if;
  end if;
end $$;
create function rpc.set_moderator(community uuid, person uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if app.role_in(community) is distinct from 'founder' or person = me then
    perform app.fail('not_allowed');
  end if;
  update public.community_members
  set role = case when on_ then 'moderator' else 'member' end::public.member_role
  where community_id = community and user_id = person and state = 'active';
  if not found then perform app.fail('not_found'); end if;
end $$;
create function rpc.create_challenge(id uuid, input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); community uuid := (input ->> 'communityId')::uuid; goal numeric := (input ->> 'goal')::numeric;
begin
  if exists (select from public.challenges c where c.id = create_challenge.id and c.created_by = me) then return id; end if;
  if app.role_in(community) is distinct from 'founder' then perform app.fail('not_allowed'); end if;
  perform app.hit('challenge', 5, '1 day');
  insert into public.challenges (id, community_id, created_by, title, description, sport, unit, goal,
    community_goal, starts_at, ends_at)
  select create_challenge.id, community, me, trim(input ->> 'title'), coalesce(trim(input ->> 'description'), ''),
    (input ->> 'sport')::public.sport_id, (input ->> 'unit')::public.challenge_unit, goal,
    goal * greatest(c.member_count, 1), (input ->> 'startsAt')::timestamptz, (input ->> 'endsAt')::timestamptz
  from public.communities c where c.id = community;
  insert into public.challenge_participants (challenge_id, user_id) values (id, me);
  return id;
end $$;
-- Joining also joins the community. True when past workouts were already enough.
create function rpc.set_challenge_joined(challenge uuid, on_ boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.challenges;
begin
  select * into target from public.challenges where id = challenge;
  if target.id is null or not app.can_see_community(target.community_id) then perform app.fail('not_found'); end if;
  perform app.lock_person(me);
  if not on_ then
    -- One that was finished stays: its XP depends on the workouts still being there.
    delete from public.challenge_participants
    where challenge_id = challenge and user_id = me and completed_at is null;
    if not found and exists (select from public.challenge_participants
      where challenge_id = challenge and user_id = me) then perform app.fail('not_allowed'); end if;
    return false;
  end if;
  if target.ends_at < now() then perform app.fail('not_allowed'); end if;
  if app.role_in(target.community_id) is null then
    if not app.can_see_inside(target.community_id) then perform app.fail('not_allowed'); end if;
    perform rpc.set_member(target.community_id, true);
  end if;
  insert into public.challenge_participants (challenge_id, user_id) values (challenge, me)
  on conflict do nothing;
  return challenge = any (app.settle_challenges(me));
end $$;

/* ---------- Events ---------- */

create function app.runs_event(event uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.events e where e.id = event
    and (e.created_by = auth.uid() or app.role_in(e.community_id) in ('founder', 'moderator')));
$$;
create function rpc.create_event(id uuid, input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.require_me();
  community uuid := (input ->> 'communityId')::uuid;
  price int := round(coalesce((input ->> 'price')::numeric, 0) * 100);
  starts timestamptz := (input ->> 'startsAt')::timestamptz;
begin
  if exists (select from public.events e where e.id = create_event.id and e.created_by = me) then return id; end if;
  if app.role_in(community) is distinct from 'founder' then perform app.fail('not_allowed'); end if;
  if starts < now() then perform app.fail('invalid'); end if;
  -- Until payments are on, only free events.
  if price <> 0 and coalesce(app.setting('paid_events'), 'false') <> 'true' then
    perform app.fail('payments_off');
  end if;
  perform app.hit('event', 10, '1 day');
  insert into public.events (id, community_id, created_by, name, sport, city, neighborhood, venue, lat,
    lng, checkin_radius_m, starts_at, ends_at, distance, level, description, capacity)
  select create_event.id, community, me, trim(input ->> 'name'), (input ->> 'sport')::public.sport_id, c.city,
    input ->> 'neighborhood', trim(input ->> 'venue'), (input ->> 'lat')::double precision,
    (input ->> 'lng')::double precision, coalesce((input ->> 'radiusM')::int, 300), starts,
    coalesce((input ->> 'endsAt')::timestamptz, starts + interval '3 hours'), input ->> 'distance',
    nullif(input ->> 'level', 'all')::public.level, trim(input ->> 'description'), (input ->> 'capacity')::int
  from public.communities c where c.id = community;
  insert into public.event_lots (event_id, name, price_cents, quantity)
  values (id, case when price = 0 then 'Gratuito' else 'Lote 1' end, price, (input ->> 'capacity')::int);
  insert into public.event_rsvps (event_id, user_id) values (id, me);
  return id;
end $$;
-- One seat for each person, never more than the capacity: the row of the event is the lock.
create function app.take_seat(event uuid, person uuid, lot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare target public.events; chosen public.event_lots;
begin
  select * into target from public.events where id = event for update;
  if exists (select from public.event_rsvps where event_id = event and user_id = person) then
    if lot is not null then
      update public.event_lots l set taken = taken + 1 where l.id = lot
        and exists (select from public.event_rsvps r where r.event_id = event and r.user_id = person and r.lot_id is null);
      update public.event_rsvps set lot_id = lot where event_id = event and user_id = person and lot_id is null;
    end if;
    return;
  end if;
  if target.cancelled_at is not null or target.ends_at < now() then perform app.fail('not_allowed'); end if;
  if target.going_count >= target.capacity then perform app.fail('sold_out'); end if;
  if lot is not null then
    select * into chosen from public.event_lots where id = lot and event_id = event for update;
    if chosen.id is null then perform app.fail('not_found'); end if;
    if chosen.taken >= chosen.quantity then perform app.fail('sold_out'); end if;
  end if;
  insert into public.event_rsvps (event_id, user_id, lot_id) values (event, person, lot);
end $$;
create function rpc.set_going(event uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.events;
begin
  if on_ then
    if not app.can_see_event(event) then perform app.fail('not_found'); end if;
    if exists (select from public.event_lots where event_id = event and price_cents > 0) then
      perform app.fail('requires_payment');
    end if;
    perform app.hit('going', 60, '1 day');
    perform app.take_seat(event, me, null);
    select * into target from public.events where id = event;
    perform app.notify(target.created_by, 'event', me, 'going:' || event, 'vai ao ' || target.name,
      'vão ao ' || target.name, '/event/' || event);
    return;
  end if;
  -- A paid seat is given back by the refund, and who was there was there.
  if exists (select from public.event_orders where event_id = event and user_id = me
      and state in ('reserved', 'processing', 'paid', 'disputed'))
    or exists (select from public.event_checkins where event_id = event and user_id = me)
  then perform app.fail('not_allowed'); end if;
  delete from public.event_rsvps where event_id = event and user_id = me;
end $$;
-- Free lots only: a paid one goes through the checkout.
create function rpc.register_free(event uuid, lot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); price int;
begin
  if not app.can_see_event(event) then perform app.fail('not_found'); end if;
  select price_cents into price from public.event_lots where id = lot and event_id = event;
  if price is null then perform app.fail('not_found'); end if;
  if price > 0 then perform app.fail('requires_payment'); end if;
  perform app.hit('going', 60, '1 day');
  perform app.take_seat(event, me, lot);
end $$;
create function rpc.cancel_event(event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.events; person uuid;
begin
  select * into target from public.events where id = event for update;
  if target.id is null or not app.runs_event(event) then perform app.fail('not_allowed'); end if;
  if target.cancelled_at is not null then return; end if;
  if target.starts_at < now() then perform app.fail('not_allowed'); end if;
  update public.events set cancelled_at = now() where id = event;
  for person in select user_id from public.event_rsvps where event_id = event loop
    if person <> me then
      perform app.notify(person, 'event', null, 'cancelled:' || event, target.name || ' foi cancelado',
        null, '/event/' || event);
    end if;
  end loop;
end $$;

/* Check-in. The organizer shows a QR that changes every 30 seconds; the token is signed by the
   database and tied to the event. A picture of it is useless a minute later. */
create function app.checkin_token(event uuid, slot bigint) returns text
language sql stable security definer set search_path = '' as $$
  select slot || '.' || encode(extensions.hmac(convert_to(event || '.' || slot, 'utf8'), value, 'sha256'), 'hex')
  from app.secrets where name = 'checkin';
$$;
-- Six digits for when the camera does not work.
create function app.checkin_digits(event uuid, slot bigint) returns text
language sql stable security definer set search_path = '' as $$
  select lpad((('x' || substr(encode(extensions.hmac(convert_to('digits.' || event || '.' || slot, 'utf8'),
    value, 'sha256'), 'hex'), 1, 8))::bit(32)::bigint % 1000000)::text, 6, '0')
  from app.secrets where name = 'checkin';
$$;
create function rpc.checkin_code(event uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare slot bigint := floor(extract(epoch from clock_timestamp()) / 30);
begin
  if not app.runs_event(event) then perform app.fail('not_allowed'); end if;
  return jsonb_build_object('token', event || '.' || app.checkin_token(event, slot),
    'digits', app.checkin_digits(event, slot),
    'expiresAt', to_timestamp((slot + 1) * 30));
end $$;
create function app.metres_between(lat1 double precision, lng1 double precision, lat2 double precision,
  lng2 double precision) returns double precision
language sql immutable set search_path = '' as $$
  select 12742000 * asin(least(1, sqrt(sin(radians(lat2 - lat1) / 2) ^ 2
    + cos(radians(lat1)) * cos(radians(lat2)) * sin(radians(lng2 - lng1) / 2) ^ 2)));
$$;
create function rpc.check_in(event uuid, code text default null, lat double precision default null,
  lng double precision default null, accuracy_m double precision default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.require_me();
  target public.events;
  slot bigint := floor(extract(epoch from clock_timestamp()) / 30);
  how text;
  near boolean;
  is_paid boolean;
  communities int;
begin
  if not app.can_see_event(event) then perform app.fail('not_found'); end if;
  select * into target from public.events where id = event;
  select count(*) into communities from public.community_members m
  where m.user_id = me and m.state = 'active';
  if exists (select from public.event_checkins where event_id = event and user_id = me) then
    return jsonb_build_object('communities', communities, 'isNew', false);
  end if;
  if target.cancelled_at is not null or now() < target.starts_at - interval '2 hours'
    or now() > target.ends_at + interval '2 hours' then perform app.fail('not_open'); end if;
  -- Few tries, so nobody finds the six digits by guessing. Kept outside the errors below: the
  -- caller gets an answer, not an exception, and the try stays counted.
  begin
    perform app.hit('checkin', 10, '10 minutes');
  exception when raise_exception then
    return jsonb_build_object('error', 'rate_limited');
  end;
  if code is not null then
    if code in (event || '.' || app.checkin_token(event, slot), event || '.' || app.checkin_token(event, slot - 1))
    then how := 'qr';
    elsif code in (app.checkin_digits(event, slot), app.checkin_digits(event, slot - 1)) then how := 'code';
    else return jsonb_build_object('error', 'invalid_code'); end if;
  end if;
  -- A phone can lie about where it is, so the position alone never confirms: it is the second proof.
  if how is null then return jsonb_build_object('error', 'needs_code'); end if;
  if lat is not null and target.lat is not null and accuracy_m between 0 and 200 then
    near := app.metres_between(lat, lng, target.lat, target.lng) - least(accuracy_m, 100) <= target.checkin_radius_m;
    if not near then return jsonb_build_object('error', 'too_far'); end if;
  end if;
  select exists (select from public.event_lots where event_id = event and price_cents > 0) into is_paid;
  if is_paid and not exists (select from public.event_orders where event_id = event and user_id = me and state = 'paid')
    and target.created_by is distinct from me
  then return jsonb_build_object('error', 'requires_payment'); end if;
  perform app.take_seat(event, me, null);
  perform app.lock_person(me);
  insert into public.event_checkins (event_id, user_id, method, location_ok)
  values (event, me, how, near) on conflict do nothing;
  if found then
    -- Once a day, and not for who runs the event and holds the code.
    if not app.runs_event(event) and not exists (
      select from public.xp_entries x where x.user_id = me and x.reason = 'checkin' and x.amount > 0
        and app.local_day(x.created_at) = app.local_day(now()))
    then perform app.set_xp(me, 'checkin', event::text, true); end if;
    perform app.settle_medals(me);
  end if;
  return jsonb_build_object('communities', communities, 'isNew', true);
end $$;
create function rpc.share_checkin(event uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not exists (select from public.event_checkins where event_id = event and user_id = me) then
    perform app.fail('not_allowed');
  end if;
  insert into public.posts (author_id, type, event_id, with_ids, points)
  values (me, 'checkin', event, array(
    select r.user_id from public.event_rsvps r
    where r.event_id = event and r.user_id <> me and app.are_connected(me, r.user_id)
    order by r.created_at limit 4), 5)
  on conflict do nothing;
end $$;

/* ---------- Conversations ---------- */

create function rpc.thread_with(person uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); pair text := least(auth.uid(), person) || ':' || greatest(auth.uid(), person); found_ uuid;
begin
  if person = me or not app.can_see(person, 'public') then perform app.fail('not_found'); end if;
  select id into found_ from public.threads where direct_key = pair;
  if found_ is not null then return found_; end if;
  perform app.hit('thread', 30, '1 day');
  insert into public.threads (direct_key) values (pair) on conflict (direct_key) do nothing;
  select id into found_ from public.threads where direct_key = pair;
  insert into public.thread_members (thread_id, user_id, state) values (found_, me, 'active'),
    (found_, person, case when app.are_connected(me, person) then 'active' else 'pending' end::public.member_state)
  on conflict do nothing;
  return found_;
end $$;
create function rpc.send_message(id uuid, thread uuid, body text, attachment jsonb default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); target public.threads; other uuid; kind text := attachment ->> 'kind'; item uuid := (attachment ->> 'id')::uuid;
begin
  if exists (select from public.messages m where m.id = send_message.id and m.author_id = me) then return; end if;
  if not app.is_in_thread(thread) then perform app.fail('not_found'); end if;
  select * into target from public.threads t where t.id = thread;
  if target.direct_key is not null then
    select user_id into other from public.thread_members where thread_id = thread and user_id <> me;
    if other is null or not app.can_see(other, 'public') then perform app.fail('not_allowed'); end if;
  end if;
  -- Nobody shares what they cannot see.
  if kind is not null and not (case kind
    when 'post' then app.can_see_post(item)
    when 'event' then app.can_see_event(item)
    when 'community' then app.can_see_community(item)
    when 'activity' then exists (select from public.activities a where a.id = item and app.can_see(a.user_id, a.visibility))
    else false end) then perform app.fail('not_found'); end if;
  perform app.hit('message', 60, '1 minute');
  if target.community_id is not null and not app.can_see_inside(target.community_id) then
    perform app.fail('not_allowed');
  end if;
  if other is not null and exists (select from public.thread_members where thread_id = thread
    and user_id = other and state = 'pending')
  -- Before being accepted, three a month. Erasing them or being refused does not start again.
  then perform app.hit('request:' || other, 3, '30 days'); end if;
  insert into public.messages (id, thread_id, author_id, text, attachment_kind, attachment_id)
  values (id, thread, me, coalesce(trim(body), ''), kind, item);
  update public.threads set last_message_at = now() where threads.id = thread;
  -- Answering accepts the request.
  update public.thread_members set last_read_at = now(), state = 'active'
  where thread_id = thread and user_id = me;
end $$;
create function rpc.delete_message(id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.messages m where m.id = delete_message.id and m.author_id = auth.uid();
$$;
create function rpc.react_to_message(message uuid, reaction text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not exists (select from public.messages m where m.id = message and m.state = 'visible'
    and app.is_in_thread(m.thread_id) and (m.author_id = me or app.can_see(m.author_id, 'public'))) then perform app.fail('not_found'); end if;
  if reaction is null then
    delete from public.message_reactions where message_id = message and user_id = me;
  else
    insert into public.message_reactions values (message, me, react_to_message.reaction)
    on conflict (message_id, user_id) do update set reaction = excluded.reaction;
  end if;
end $$;
create function rpc.mark_thread_read(thread uuid) returns void
language sql security definer set search_path = '' as $$
  update public.thread_members set last_read_at = now() where thread_id = thread and user_id = auth.uid();
$$;
create function rpc.answer_message_request(thread uuid, accept boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not exists (select from public.thread_members where thread_id = thread and user_id = me and state = 'pending')
  then perform app.fail('not_found'); end if;
  if accept then
    update public.thread_members set state = 'active' where thread_id = thread and user_id = me;
  else
    delete from public.threads where id = thread;
  end if;
end $$;

/* ---------- Reports ---------- */

create function app.author_of(target public.report_target, item uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select case target
    when 'post' then (select author_id from public.posts where id = item)
    when 'comment' then (select author_id from public.comments where id = item)
    when 'story' then (select user_id from public.story_frames where id = item)
    when 'message' then (select author_id from public.messages where id = item)
    when 'profile' then (select id from public.profiles where id = item)
    when 'community' then (select founder_id from public.communities where id = item)
    when 'event' then (select created_by from public.events where id = item)
  end;
$$;
create function app.set_state(target public.report_target, item uuid, wanted public.content_state) returns void
language plpgsql security definer set search_path = '' as $$
begin
  case target
    when 'post' then update public.posts set state = wanted where id = item and (wanted <> 'under_review' or state = 'visible');
    when 'comment' then update public.comments set state = wanted where id = item and (wanted <> 'under_review' or state = 'visible');
    when 'story' then update public.story_frames set state = wanted where id = item and (wanted <> 'under_review' or state = 'visible');
    when 'message' then update public.messages set state = wanted where id = item and (wanted <> 'under_review' or state = 'visible');
    when 'community' then update public.communities set state = wanted where id = item and (wanted <> 'under_review' or state = 'visible');
    when 'event' then update public.events set state = wanted where id = item and (wanted <> 'under_review' or state = 'visible');
    -- A person is never hidden by the reports alone: somebody decides.
    when 'profile' then null;
  end case;
end $$;
create function app.snapshot(target public.report_target, item uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case target
    when 'post' then (select to_jsonb(x) - 'search' from public.posts x where id = item)
    when 'comment' then (select to_jsonb(x) from public.comments x where id = item)
    when 'story' then (select to_jsonb(x) from public.story_frames x where id = item)
    when 'message' then (select to_jsonb(x) from public.messages x where id = item)
    when 'profile' then (select jsonb_build_object('name', name, 'headline', headline, 'bio', bio,
      'photo', photo, 'cover', cover, 'links', links) from public.profiles where id = item)
    when 'community' then (select to_jsonb(x) - 'search' from public.communities x where id = item)
    when 'event' then (select to_jsonb(x) - 'search' from public.events x where id = item) end;
$$;
create function rpc.report(target public.report_target, item uuid, reason public.report_reason,
  details text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); subject uuid := app.author_of(target, item);
  can boolean; total int; is_new int; alone int;
begin
  can := case target
    when 'post' then app.can_see_post(item)
    when 'comment' then exists (select from public.comments c where c.id = item and app.can_see_post(c.post_id))
    when 'story' then app.can_see(subject, 'public')
    when 'message' then exists (select from public.messages m where m.id = item and app.is_in_thread(m.thread_id))
    when 'profile' then true
    when 'community' then app.can_see_community(item)
    when 'event' then app.can_see_event(item) end;
  if not coalesce(can, false) then perform app.fail('not_found'); end if;
  if subject = me then perform app.fail('not_allowed'); end if;
  -- The same answer for a profile that does not exist and for one that blocked who reports.
  if subject is null then return; end if;
  perform app.hit('report', 20, '1 day');
  insert into public.reports (reporter_id, target, target_id, subject_id, reason, details, snapshot)
  values (me, target, item, subject, reason, nullif(trim(details), ''), app.snapshot(target, item))
  on conflict do nothing;
  get diagnostics is_new = row_count;
  if is_new = 0 then return; end if;
  select count(*) into total from public.reports r where r.target = report.target and r.target_id = item
    and r.state = 'open';
  -- One person alone hides only a single piece of content about a child, twice a day, and never
  -- again after a report of theirs was turned down.
  select count(*) into alone from public.reports r where r.reporter_id = me and r.reason = 'minor_safety'
    and r.target in ('post', 'comment', 'story', 'message') and (r.state = 'dismissed' or r.created_at > now() - interval '1 day');
  if total >= (app.setting('reports_to_hide'))::int
    or (reason = 'minor_safety' and target in ('post', 'comment', 'story', 'message') and alone <= 2)
  then perform app.set_state(target, item, 'under_review'); end if;
end $$;

revoke execute on all functions in schema app from anon;
revoke execute on all functions in schema rpc from anon;
select app.expose();
