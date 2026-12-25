/* Live updates, the route of a workout, the copy of my data and what happens when a person leaves. */

/* ---------- Live ---------- */

-- One private channel for each person: nobody listens to another one, and only the database writes.
create policy "listens to the own channel" on realtime.messages for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'user:' || (select auth.uid()));

create function app.tell(person uuid, event text, payload jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  select realtime.send(payload, event, 'user:' || person, true);
$$;

-- Ids only: whoever receives it asks for the content, which passes through the same rules as ever.
create function app.tell_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare thread uuid := coalesce(new.thread_id, old.thread_id);
begin
  perform app.tell(m.user_id, 'message', jsonb_build_object('threadId', thread))
  from public.thread_members m
  where m.thread_id = thread and not app.is_blocked(m.user_id, coalesce(new.author_id, old.author_id));
  return null;
end $$;
create trigger tell after insert or delete or update of state on public.messages
  for each row execute function app.tell_message();

create function app.tell_reaction() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.tell(m.user_id, 'message', jsonb_build_object('threadId', x.thread_id))
  from public.messages x join public.thread_members m on m.thread_id = x.thread_id
  where x.id = coalesce(new.message_id, old.message_id) and m.user_id <> coalesce(new.user_id, old.user_id);
  return null;
end $$;
create trigger tell after insert or update or delete on public.message_reactions
  for each row execute function app.tell_reaction();

-- "Lida": only between two people, where it says something about one of them.
create function app.tell_read() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.tell(m.user_id, 'message', jsonb_build_object('threadId', new.thread_id))
  from public.thread_members m join public.threads t on t.id = m.thread_id
  where m.thread_id = new.thread_id and m.user_id <> new.user_id and t.direct_key is not null
    and exists (select from public.messages x where x.thread_id = new.thread_id
      and x.author_id = m.user_id and x.created_at > old.last_read_at);
  return null;
end $$;
create trigger tell_read after update of last_read_at on public.thread_members
  for each row when (new.state = 'active') execute function app.tell_read();

create function app.tell_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.tell(new.user_id, 'news');
  return null;
end $$;
create trigger tell after insert or update of actor_ids on public.notifications
  for each row execute function app.tell_notification();

create function rpc.tell_typing(thread uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not app.is_in_thread(thread) then perform app.fail('not_found'); end if;
  perform app.hit('typing', 60, '1 minute');
  -- A request that was not accepted yet does not tell that somebody is there.
  if exists (select from public.thread_members where thread_id = thread and state = 'pending') then return; end if;
  perform app.tell(m.user_id, 'typing', jsonb_build_object('threadId', thread, 'userId', me))
  from public.thread_members m
  where m.thread_id = thread and m.user_id <> me and not app.is_blocked(m.user_id, me)
  limit 100;
end $$;

/* ---------- Route ---------- */

-- Without the first and the last 200 metres, which usually show where the person lives.
create function app.trim_route(points jsonb, metres double precision default 200) returns jsonb
language sql immutable set search_path = '' as $$
  with p as (
    select n, (point ->> 0)::double precision as lat, (point ->> 1)::double precision as lng
    from jsonb_array_elements(points) with ordinality x (point, n)
  ), ends as (
    select (select lat from p order by n limit 1) as lat1, (select lng from p order by n limit 1) as lng1,
      (select lat from p order by n desc limit 1) as lat2, (select lng from p order by n desc limit 1) as lng2
  )
  -- By distance from both ends, not by the path: a lap that passes by the door again is cut too.
  select coalesce(jsonb_agg(jsonb_build_array(round(lat::numeric, 5), round(lng::numeric, 5)) order by n), '[]')
  from p, ends
  where app.metres_between(lat, lng, lat1, lng1) > metres and app.metres_between(lat, lng, lat2, lng2) > metres;
$$;
create function rpc.save_route(activity uuid, points jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if not exists (select from public.activities a where a.id = activity and a.user_id = me and a.source = 'live') then
    perform app.fail('not_allowed');
  end if;
  if jsonb_typeof(points) <> 'array' or jsonb_array_length(points) not between 2 and 20000
    or pg_column_size(points) > 1000000
    or exists (select from jsonb_array_elements(points) p where jsonb_typeof(p) <> 'array'
      or jsonb_typeof(p -> 0) <> 'number' or jsonb_typeof(p -> 1) <> 'number'
      or (p ->> 0)::numeric not between -90 and 90 or (p ->> 1)::numeric not between -180 and 180)
  then perform app.fail('invalid'); end if;
  insert into public.activity_routes (activity_id, points, shared_points)
  values (activity, points, app.trim_route(points)) on conflict do nothing;
end $$;
create function rpc.set_route_shared(activity uuid, on_ boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.activity_routes r set is_shared = on_
  where r.activity_id = activity
    and exists (select from public.activities a where a.id = activity and a.user_id = auth.uid());
  if not found then perform app.fail('not_allowed'); end if;
end $$;

/* ---------- My data ---------- */

-- Everything that belongs to the person (LGPD, art. 18). Not what others wrote about them in
-- reports, nor the marks of the moderation.
create function rpc.export_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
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
    ('public', 'comments', 'author_id'), ('public', 'comment_likes', 'user_id'), ('public', 'saved_posts', 'user_id'),
    ('public', 'story_frames', 'user_id'), ('public', 'messages', 'author_id'),
    ('public', 'message_reactions', 'user_id'), ('public', 'notifications', 'user_id'),
    ('public', 'search_history', 'user_id'), ('public', 'consents', 'user_id'), ('public', 'entitlements', 'user_id'),
    ('health', 'health_days', 'user_id')) x (space, name, owner)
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
    'reports_i_made', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'reason', reason,
      'details', details, 'created_at', created_at)), '[]') from public.reports where reporter_id = me));
end $$;

/* ---------- Leaving ---------- */

-- A community does not die with its founder: it goes to a moderator or to the oldest member.
create function app.leave_communities() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record; heir uuid;
begin
  for c in select id from public.communities where founder_id = old.id loop
    select m.user_id into heir from public.community_members m join public.profiles p on p.id = m.user_id
    where m.community_id = c.id and m.user_id <> old.id and m.state = 'active' and p.status = 'active'
    order by m.role = 'moderator' desc, m.joined_at limit 1;
    if heir is null then
      delete from public.communities where id = c.id;
    else
      delete from public.community_members where community_id = c.id and user_id = old.id;
      update public.communities set founder_id = heir where id = c.id;
      update public.community_members set role = 'founder' where community_id = c.id and user_id = heir;
      perform app.notify(heir, 'community', null, 'founder:' || c.id,
        'Você agora cuida desta comunidade: quem a criou saiu do ZELLA', null, '/community/' || c.id);
    end if;
  end loop;
  return old;
end $$;
create trigger leave_communities before delete on public.profiles
  for each row execute function app.leave_communities();

-- Erasing somebody with thousands of ties in one go would hold thousands of rows. The function
-- that erases accounts calls this until it answers 0, each time in a transaction of its own.
create function public.unlink_batch(person uuid) returns int
language plpgsql security invoker set search_path = '' as $$
declare total int := 0; n int;
begin
  delete from public.post_kudos where ctid = any (array(select ctid from public.post_kudos where user_id = person limit 500));
  get diagnostics n = row_count; total := total + n;
  delete from public.follows where ctid = any (array(select ctid from public.follows
    where person in (follower_id, followed_id) limit 500));
  get diagnostics n = row_count; total := total + n;
  delete from public.connections where ctid = any (array(select ctid from public.connections
    where person in (low_id, high_id) limit 200));
  get diagnostics n = row_count;
  return total + n;
end $$;
revoke execute on function public.unlink_batch(uuid) from public, anon, authenticated;
grant execute on function public.unlink_batch(uuid) to service_role;

/* ---------- Two locks ---------- */

-- The app reads almost everything through functions, so the tables themselves are closed: the
-- rules of each row stay as a second lock, and nobody can send a slow query of their own.
do $$
declare t record;
begin
  for t in select c.relname as name, string_agg(quote_ident(a.attname), ', ') as columns
    from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
    where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname <> all (array[
      'user_prefs', 'profile_visibility', 'personal_records', 'resume_items', 'mutes', 'plan_days', 'saved_events',
      'saved_posts', 'hidden_posts', 'notifications', 'search_history', 'paywall_claims'])
    group by c.relname
  loop
    execute format('revoke select, select (%s) on public.%I from authenticated', t.columns, t.name);
  end loop;
end $$;
grant select (id) on public.profiles to authenticated;

revoke execute on all functions in schema app from public, anon;
select app.expose();
