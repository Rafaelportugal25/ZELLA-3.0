/* ---------- Session, limits and errors ---------- */

-- Everybody who writes passes here.
create function app.require_me() returns uuid
language plpgsql security definer set search_path = '' as $$
declare me public.profiles;
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then perform app.fail('signed_out'); end if;
  if not me.onboarded or me.status = 'underage'
    or (me.status = 'suspended' and coalesce(me.suspended_until, 'infinity') > now())
  then perform app.fail('not_allowed'); end if;
  return me.id;
end $$;

create function app.hit(what text, max_hits int, every interval) returns void
language plpgsql security definer set search_path = '' as $$
declare total int;
begin
  insert into public.rate_limits as r (user_id, action, window_start)
  values (auth.uid(), what, date_bin(every, now(), 'epoch'))
  on conflict (user_id, action, window_start) do update set hits = r.hits + 1
  returning hits into total;
  if total > max_hits then perform app.fail('rate_limited'); end if;
end $$;

-- One thing at a time for each person: points, records and medals never race.
create function app.lock_person(person uuid) returns void
language sql security definer set search_path = '' as $$
  select pg_advisory_xact_lock(hashtextextended('person:' || person, 0));
$$;

/* ---------- XP: the numbers of src/lib/scoring.ts ---------- */

create function app.xp_amount(reason public.xp_reason) returns int
language sql immutable set search_path = '' as $$
  select case reason when 'workout' then 40 when 'checkin' then 60 when 'challenge' then 200
    when 'community' then 20 when 'streak' then 25 end;
$$;
-- Repeating an action never pays twice; undoing it gives the points back.
create function app.set_xp(person uuid, why public.xp_reason, source text, on_ boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare total int; last_step int;
begin
  select coalesce(sum(amount), 0), coalesce(max(step), 0) into total, last_step
  from public.xp_entries where user_id = person and reason = why and source_id = source;
  if (total > 0) = on_ then return false; end if;
  insert into public.xp_entries (user_id, reason, source_id, step, amount)
  values (person, why, source, last_step + 1, case when on_ then app.xp_amount(why) else -total end);
  return true;
end $$;
create function app.count_xp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set xp = xp + new.amount where id = new.user_id;
  return null;
end $$;
create trigger count_xp after insert on public.xp_entries
  for each row execute function app.count_xp();

/* ---------- Daily points of the communities ---------- */

create function app.add_points(person uuid, on_day date, more_seconds int, more_checkins int)
returns void
language sql security definer set search_path = '' as $$
  insert into public.daily_points as d (user_id, day, seconds, checkins)
  select person, on_day, greatest(more_seconds, 0), greatest(more_checkins, 0)
  -- An account on its way out takes its points along.
  where exists (select from public.profiles where id = person)
  on conflict (user_id, day) do update
    set seconds = greatest(d.seconds + more_seconds, 0),
        checkins = greatest(d.checkins + more_checkins, 0);
$$;
create function app.count_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform app.add_points(new.user_id, app.local_day(new.started_at), new.duration_sec, 0);
  else
    perform app.add_points(old.user_id, app.local_day(old.started_at), -old.duration_sec, 0);
  end if;
  return null;
end $$;
create trigger count_activity after insert or delete on public.activities
  for each row execute function app.count_activity();
create function app.count_checkin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Who created the event holds the code, so their own check-in is worth nothing.
  if tg_op = 'INSERT' and not exists (select from public.events
    where id = new.event_id and created_by = new.user_id) then
    perform app.add_points(new.user_id, app.local_day(new.created_at), 0, 1);
  elsif tg_op = 'DELETE' and not exists (select from public.events
    where id = old.event_id and created_by = old.user_id) then
    perform app.add_points(old.user_id, app.local_day(old.created_at), 0, -1);
  end if;
  return null;
end $$;
create trigger count_checkin after insert or delete on public.event_checkins
  for each row execute function app.count_checkin();

-- 1 point per hour, 5 per check-in, last 30 days. More than 6 hours or one check-in
-- in a day do not count, nor what
-- came before the person joined.
create function app.member_points(community uuid)
returns table (user_id uuid, points numeric)
language sql stable security definer set search_path = '' as $$
  select m.user_id,
    coalesce(sum(least(d.seconds, 21600) / 3600.0 + least(d.checkins, 1) * 5), 0)
  from public.community_members m
  left join public.daily_points d on d.user_id = m.user_id
    and d.day > app.local_day(now()) - 30
    and d.day >= app.local_day(m.joined_at)
  where m.community_id = community and m.state = 'active'
  group by m.user_id;
$$;
create function app.city_ranking(in_city public.city_id)
returns table (community_id uuid, points int, active_members int, points_per_member numeric,
  "position" int)
language sql stable security definer set search_path = '' as $$
  -- Who joined before the window counts in full, so it is added up once for each person, whatever
  -- the number of communities. Only the newer ones need to go day by day.
  with recent as materialized (
    select user_id, day, least(seconds, 21600) + least(checkins, 1) * 18000 as worth
    from public.daily_points where day > app.local_day(now()) - 30
  ), person as materialized (
    select user_id, sum(worth) as worth from recent group by user_id
  ), member as (
    select m.community_id, m.user_id, m.joined_at from public.community_members m
    join public.communities c on c.id = m.community_id
    where c.city = in_city and c.state = 'visible' and m.state = 'active'
  ), score as (
    select m.community_id, p.worth from member m join person p on p.user_id = m.user_id
    where m.joined_at < now() - interval '32 days'
    union all
    select m.community_id, sum(r.worth) from (
      select community_id, user_id, app.local_day(joined_at) as since from member
      where joined_at >= now() - interval '32 days' offset 0
    ) m join recent r on r.user_id = m.user_id and r.day >= m.since
    group by m.community_id, m.user_id
  ), totals as (
    select c.id, c.name, coalesce(sum(s.worth), 0) / 3600.0 as points, greatest(count(s.worth), 1)::int as active
    from public.communities c left join score s on s.community_id = c.id
    where c.city = in_city and c.state = 'visible' group by c.id
  )
  select id, round(points)::int, active, points / greatest(active, 5),
    row_number() over (order by points / greatest(active, 5) desc, name, id)::int
  from totals;
$$;

/* ---------- Streak, challenges, records and medals ---------- */

-- Days in a row, each run with its first day.
create function app.training_runs(person uuid, honest boolean)
returns table (first_day date, length int)
language sql stable security definer set search_path = '' as $$
  with days as (
    select distinct app.local_day(started_at) as day from public.activities
    where user_id = person
      -- For the XP, a day only counts when it was registered close to when it happened.
      and (not honest or created_at < started_at + interval '3 days')
  )
  select min(day), count(*)::int
  from (select day, day - (row_number() over (order by day))::int as run from days) d
  group by run;
$$;
create function app.streak(person uuid) returns int
language sql stable security definer set search_path = '' as $$
  -- Today is still open, so a run that ended yesterday is alive.
  select coalesce((
    select length from app.training_runs(person, false)
    where first_day + length >= app.local_day(now())
      and first_day <= app.local_day(now())
    order by first_day desc limit 1
  ), 0);
$$;
-- 25 XP for each whole week in a row.
create function app.settle_streak(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare due text[]; paid text[]; source text;
begin
  select coalesce(array_agg(first_day || ':' || week), '{}') into due
  from app.training_runs(person, true), generate_series(1, length / 7) week;
  select coalesce(array_agg(source_id), '{}') into paid from (
    select source_id from public.xp_entries where user_id = person and reason = 'streak'
    group by source_id having sum(amount) > 0
  ) x;
  foreach source in array paid loop
    if source <> all (due) then perform app.set_xp(person, 'streak', source, false); end if;
  end loop;
  foreach source in array due loop
    if source <> all (paid) then perform app.set_xp(person, 'streak', source, true); end if;
  end loop;
end $$;

create function app.challenge_progress(challenge uuid, person uuid) returns numeric
language sql stable security definer set search_path = '' as $$
  -- What was done before the challenge existed does not count, so everyone starts from zero.
  select coalesce(sum(case c.unit
      when 'km' then coalesce(a.distance_km, 0)
      when 'h' then a.duration_sec / 3600.0
      else 1 end), 0)
  from public.challenges c
  join public.activities a on a.user_id = person and a.sport = c.sport
    and a.started_at >= greatest(c.starts_at, c.created_at - interval '5 minutes')
    and a.started_at <= c.ends_at and a.duration_sec >= 600
  where c.id = challenge;
$$;
-- Gives or takes back the XP of the challenges. Returns the ones just finished.
create function app.settle_challenges(person uuid) returns uuid[]
language plpgsql security definer set search_path = '' as $$
declare row record; done uuid[] := '{}'; paid_recently int; own_recently int;
begin
  for row in
    select c.id, c.goal, c.created_by, p.completed_at, app.challenge_progress(c.id, person) as value
    from public.challenge_participants p join public.challenges c on c.id = p.challenge_id
    where p.user_id = person and c.ends_at > now() - interval '7 days'
  loop
    if row.value >= row.goal and row.completed_at is null then
      update public.challenge_participants set completed_at = now()
      where challenge_id = row.id and user_id = person;
      done := done || row.id;
      -- Six a month at most, and one of those the person created.
      select count(*), count(*) filter (where c.created_by = person) into paid_recently, own_recently
      from public.xp_entries x join public.challenges c on c.id::text = x.source_id
      where x.user_id = person and x.reason = 'challenge' and x.amount > 0
        and x.created_at > now() - interval '30 days'
        -- Not the ones that were taken back.
        and (select sum(y.amount) from public.xp_entries y where y.user_id = person
          and y.reason = 'challenge' and y.source_id = x.source_id) > 0;
      if paid_recently < 6 and (row.created_by is distinct from person or own_recently < 1) then
        perform app.set_xp(person, 'challenge', row.id::text, true);
      end if;
    elsif row.value < row.goal and row.completed_at is not null then
      update public.challenge_participants set completed_at = null
      where challenge_id = row.id and user_id = person;
      perform app.set_xp(person, 'challenge', row.id::text, false);
    end if;
  end loop;
  return done;
end $$;

-- Best times of the classic distances, from the workouts. Returns the label of the best new one.
create function app.settle_records(person uuid, activity uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare race record; best record; beaten text;
begin
  for race in select * from (values ('5 km', 5.0), ('10 km', 10.0), ('21 km', 21.0975),
    ('42 km', 42.195)) r (label, km)
  loop
    select a.id, a.started_at, a.source,
      round(a.duration_sec * race.km / a.distance_km, 0) as value into best
    from public.activities a
    where a.user_id = person and a.sport = 'run'
      and a.distance_km >= race.km * 0.995 and a.distance_km < race.km * 1.1
    order by a.duration_sec / a.distance_km, a.started_at limit 1;
    if best.id is null then continue; end if;
    -- The first time is a mark, not a broken record.
    if best.id = activity and exists (
      select from public.personal_records
      where user_id = person and sport = 'run' and label = race.label and value > best.value
    ) then beaten := race.label; end if;
    insert into public.personal_records as r (user_id, sport, label, kind, value, date, verified, activity_id)
    values (person, 'run', race.label, 'time', best.value, best.started_at, best.source = 'watch', best.id)
    -- What the person typed stays in a row of its own, and comes back if this workout goes away.
    on conflict (user_id, sport, label) where activity_id is not null do update
      set value = excluded.value, date = excluded.date, verified = excluded.verified,
          activity_id = excluded.activity_id
      where excluded.value < r.value;
  end loop;
  return beaten;
end $$;

create function app.settle_medals(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare earned text[];
begin
  select array_remove(array[
    case when a.total > 0 then 'm_first' end,
    case when s.longest >= 7 then 'm_streak7' end,
    case when s.longest >= 30 then 'm_streak30' end,
    case when a.run >= 10 then 'm_10k' end,
    case when a.run >= 21 then 'm_21k' end,
    case when a.run >= 42 then 'm_42k' end,
    case when k.total >= 1 then 'm_race' end,
    case when k.total >= 5 then 'm_race5' end,
    case when a.early >= 10 then 'm_early' end,
    case when m.total >= 3 then 'm_team' end,
    case when m.founded then 'm_founder' end,
    case when a.year_hours >= 100 then 'm_100h' end
  ], null) into earned
  from
    (select count(*) as total, coalesce(max(distance_km) filter (where sport = 'run'), 0) as run,
      count(*) filter (where extract(hour from started_at at time zone 'America/Sao_Paulo') < 7) as early,
      coalesce(sum(duration_sec) filter (where started_at > now() - interval '1 year'), 0) / 3600.0
        as year_hours
      from public.activities where user_id = person) a,
    (select coalesce(max(length), 0) as longest from app.training_runs(person, false)) s,
    (select count(*) as total from public.event_checkins where user_id = person) k,
    (select count(*) as total, coalesce(bool_or(role = 'founder'), false) as founded
      from public.community_members where user_id = person and state = 'active') m;
  delete from public.user_medals where user_id = person and medal_id <> all (earned)
    -- The year moves on, and what was earned stays.
    and medal_id <> 'm_100h';
  insert into public.user_medals (user_id, medal_id) select person, unnest(earned)
  on conflict do nothing;
end $$;

/* ---------- Counters ---------- */

create function app.count_connection() returns trigger
language plpgsql security definer set search_path = '' as $$
declare was int := 0; is_ int := 0; pair uuid[];
begin
  if tg_op <> 'INSERT' and old.accepted_at is not null then was := 1; end if;
  if tg_op <> 'DELETE' and new.accepted_at is not null then is_ := 1; end if;
  if was <> is_ then
    pair := case when tg_op = 'DELETE' then array[old.low_id, old.high_id]
      else array[new.low_id, new.high_id] end;
    -- Always in the same order, so two of these never wait for each other.
    perform from public.profiles where id = any (pair) order by id for no key update;
    update public.profiles set connections_count = connections_count + is_ - was
    where id = any (pair);
  end if;
  return null;
end $$;
create trigger count_connection after insert or update or delete on public.connections
  for each row execute function app.count_connection();

create function app.count_child() returns trigger
language plpgsql security definer set search_path = '' as $$
declare step int := case when tg_op = 'INSERT' then 1 else -1 end;
begin
  case tg_table_name
    when 'follows' then
      update public.profiles set followers_count = followers_count + step
      where id = case when step = 1 then new.followed_id else old.followed_id end;
    when 'post_kudos' then
      update public.posts set kudos_count = kudos_count + step
      where id = case when step = 1 then new.post_id else old.post_id end;
    when 'comment_likes' then
      update public.comments set likes_count = likes_count + step
      where id = case when step = 1 then new.comment_id else old.comment_id end;
    when 'event_rsvps' then
      update public.events set going_count = going_count + step
      where id = case when step = 1 then new.event_id else old.event_id end;
      update public.event_lots set taken = taken + step
      where id = case when step = 1 then new.lot_id else old.lot_id end;
  end case;
  return null;
end $$;
create trigger count_child after insert or delete on public.follows
  for each row execute function app.count_child();
create trigger count_child after insert or delete on public.post_kudos
  for each row execute function app.count_child();
create trigger count_child after insert or delete on public.comment_likes
  for each row execute function app.count_child();
create trigger count_child after insert or delete on public.event_rsvps
  for each row execute function app.count_child();

create function app.count_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare step int := 0; post uuid;
begin
  if tg_op <> 'DELETE' and new.state = 'visible' then step := step + 1; end if;
  if tg_op <> 'INSERT' and old.state = 'visible' then step := step - 1; end if;
  post := case when tg_op = 'DELETE' then old.post_id else new.post_id end;
  if step <> 0 then
    update public.posts set comment_count = comment_count + step where id = post;
  end if;
  return null;
end $$;
create trigger count_comment after insert or delete or update of state on public.comments
  for each row execute function app.count_comment();

-- Members come and go from the community and from its conversation together.
create function app.follow_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
declare was boolean := false; is_ boolean := false; person uuid; community uuid; thread uuid;
begin
  if tg_op <> 'INSERT' then
    was := old.state = 'active'; person := old.user_id; community := old.community_id;
  end if;
  if tg_op <> 'DELETE' then
    is_ := new.state = 'active'; person := new.user_id; community := new.community_id;
  end if;
  if was = is_ then return null; end if;
  update public.communities set member_count = member_count + case when is_ then 1 else -1 end
  where id = community;
  select id into thread from public.threads where community_id = community;
  if is_ and thread is not null then
    insert into public.thread_members (thread_id, user_id) values (thread, person)
    on conflict do nothing;
  elsif not is_ then
    delete from public.thread_members where thread_id = thread and user_id = person;
    delete from public.challenge_participants p using public.challenges c
    where p.challenge_id = c.id and c.community_id = community and p.user_id = person
      and p.completed_at is null;
    -- The seats of a private community go with it, but for the paid ones.
    delete from public.event_rsvps r using public.events e, public.communities o
    where e.id = r.event_id and o.id = e.community_id and o.id = community and o.is_private
      and r.user_id = person and e.starts_at > now()
      and not exists (select from public.event_orders b where b.event_id = e.id and b.user_id = person
        and b.state in ('reserved', 'processing', 'paid', 'disputed'));
  end if;
  return null;
end $$;
create trigger follow_membership after insert or update of state or delete
  on public.community_members for each row execute function app.follow_membership();

/* ---------- Notifications ---------- */

-- `one` follows the name of the actor; `many` follows "e mais N pessoas".
create function app.notify(person uuid, about public.notification_kind, actor uuid, group_ text,
  one text, many text, link text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if person is null or person = actor then return; end if;
  if actor is not null and (app.is_blocked(person, actor)
    or exists (select from public.mutes where user_id = person and muted_id = actor)) then return; end if;
  if about <> 'moderation' and exists (
    select from public.user_prefs where user_id = person and about = any (silenced)
  ) then return; end if;
  insert into public.notifications as n (user_id, kind, actor_id, actor_ids, text, href, group_key)
  values (person, about, actor, array_remove(array[actor], null), one, link, group_)
  on conflict (user_id, group_key) where read_at is null do update set
    actor_id = excluded.actor_id,
    actor_ids = excluded.actor_ids || array_remove(n.actor_ids, excluded.actor_id),
    created_at = now(),
    text = case cardinality(array_remove(n.actor_ids, excluded.actor_id))
      when 0 then excluded.text
      when 1 then 'e mais 1 pessoa ' || coalesce(many, one)
      else 'e mais ' || cardinality(array_remove(n.actor_ids, excluded.actor_id)) || ' pessoas '
        || coalesce(many, one) end;
end $$;
create function app.unnotify(person uuid, group_ text, actor uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.notifications
  where user_id = person and group_key = group_ and read_at is null and actor_ids = array[actor];
$$;

/* ---------- Public functions ---------- */

-- For each function of `rpc`, one in `public` with the same name that runs as the caller. The API
-- only sees those, and none of them has the rights of the owner.
create function app.expose() returns void
language plpgsql set search_path = '' as $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature from pg_catalog.pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and pg_catalog.obj_description(p.oid, 'pg_proc') = 'exposed from rpc'
  loop execute format('drop function %s', f.signature); end loop;
  for f in
    select p.oid, p.proname, p.provolatile,
      pg_catalog.pg_get_function_arguments(p.oid) as arguments,
      pg_catalog.pg_get_function_identity_arguments(p.oid) as identity,
      pg_catalog.pg_get_function_result(p.oid) as result,
      (select coalesce(string_agg(format('%I => %I', name, name), ', '), '')
        from unnest(p.proargnames[1:p.pronargs]) name) as passed
    from pg_catalog.pg_proc p where p.pronamespace = 'rpc'::regnamespace
  loop
    execute format(
      'create function public.%I(%s) returns %s language sql %s security invoker set search_path = '''' as $f$ select rpc.%I(%s) $f$',
      f.proname, f.arguments, f.result, case f.provolatile when 'v' then 'volatile' else 'stable' end,
      f.proname, f.passed);
    execute format('comment on function public.%I(%s) is %L', f.proname, f.identity, 'exposed from rpc');
    execute format('revoke execute on function public.%I(%s), rpc.%I(%s) from public, anon',
      f.proname, f.identity, f.proname, f.identity);
    execute format('grant execute on function public.%I(%s), rpc.%I(%s) to authenticated, service_role',
      f.proname, f.identity, f.proname, f.identity);
  end loop;
end $$;
revoke execute on all functions in schema app from anon;
