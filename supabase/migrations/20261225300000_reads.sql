/* What the screens read: the same shapes as src/services/types.ts, one call for each list.
   These run with the rights of the owner, so each one filters by who is asking. `app.scope()` is
   computed once for each call instead of asking for each row. */

create function app.iso(moment timestamptz) returns text
language sql stable parallel safe set search_path = '' as $$
  select to_char(moment at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"');
$$;
create function app.words(query text) returns text
language sql immutable parallel safe set search_path = '' as $$
  -- The person types text, not a pattern.
  select '%' || regexp_replace(app.plain(left(trim(query), 80)), '([\\%_])', '\\\1', 'g') || '%';
$$;

create type app.viewer as (id uuid, connected uuid[], following uuid[], hidden uuid[], muted uuid[]);
create function app.scope(looks_around boolean default true) returns app.viewer
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer;
begin
  v.id := auth.uid();
  if v.id is null then raise exception 'signed_out' using errcode = 'P0001'; end if;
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
end $$;

/* ---------- People ---------- */

-- Name, picture and what the lists show. Nothing that depends on the visibility of a section.
create function app.card(p public.profiles) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object(
    'id', p.id, 'name', p.name, 'headline', p.headline, 'bio', p.bio,
    'city', coalesce(p.city, 'rj'), 'neighborhood', coalesce(p.neighborhood, ''),
    'sports', p.sports, 'level', coalesce(p.level, 'beginner'), 'times', p.times,
    'xp', p.xp, 'isPro', app.is_pro(p.id), 'connectionsCount', p.connections_count,
    'followersCount', p.followers_count, 'photo', p.photo, 'cover', p.cover,
    'connectionIds', '[]'::jsonb, 'followingIds', '[]'::jsonb, 'records', '[]'::jsonb,
    'resume', '[]'::jsonb, 'medalIds', '[]'::jsonb, 'recommendations', '[]'::jsonb,
    'stats', '{"workouts":0,"km":0,"hours":0,"races":0}'::jsonb));
$$;
create function app.card(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app.card(p) from public.profiles p where p.id = person;
$$;
-- A card plus what there is between the two people.
create function app.person(p public.profiles, v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app.card(p) || jsonb_build_object(
    'isMe', p.id = v.id,
    'connection', case when p.id = v.id then 'none' else coalesce((
      select case when c.accepted_at is not null then 'connected'
        when c.requested_by = v.id then 'sent' else 'received' end
      from public.connections c
      where c.low_id = least(v.id, p.id) and c.high_id = greatest(v.id, p.id)), 'none') end,
    'isFollowing', p.id = any (v.following),
    'mutualCount', case when p.id = v.id then 0 else (
      select count(*) from public.connections c
      where p.id in (c.low_id, c.high_id) and c.accepted_at is not null
        and case when c.low_id = p.id then c.high_id else c.low_id end = any (v.connected)) end);
$$;

-- The whole profile. A section that is closed for who asks comes empty and marked as private.
create function rpc.get_user(person uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(person is not null and person is distinct from auth.uid()); p public.profiles; mine boolean; open_ jsonb; result jsonb;
begin
  select * into p from public.profiles where id = coalesce(person, v.id);
  mine := p.id = v.id;
  if p.id is null then perform app.fail(case when person is null then 'signed_out' else 'not_found' end); end if;
  if not mine and not app.can_see(p.id, 'public') then perform app.fail('not_found'); end if;
  select jsonb_object_agg(section, app.can_see_section(p.id, section)) into open_
  from unnest(enum_range(null::public.profile_section)) section;
  result := app.person(p, v) || jsonb_build_object(
    'links', p.links, 'pinned', p.pinned,
    'visibility', (select jsonb_object_agg(section, case
        when mine then app.section_visibility(p.id, section)::text
        when (open_ ->> section::text)::boolean then 'public' else 'private' end)
      from unnest(enum_range(null::public.profile_section)) section));
  if p.goal_kind is not null and (mine or p.goal_kind = 'race') then
    result := result || jsonb_build_object('goal', jsonb_strip_nulls(jsonb_build_object('kind', p.goal_kind,
      'eventId', p.goal_event_id, 'date', app.iso(p.goal_date))));
  end if;
  if (open_ ->> 'activity')::boolean then
    result := result || jsonb_build_object('stats', (
      select jsonb_build_object('workouts', count(*), 'km', round(coalesce(sum(a.distance_km), 0)),
        'hours', round(coalesce(sum(a.duration_sec), 0) / 3600.0),
        'races', case when (open_ ->> 'resume')::boolean then (
          select count(*) from public.resume_items r where r.user_id = p.id and r.kind = 'race'
            and r.starts_at > now() - interval '1 year') else 0 end)
      from public.activities a
      where a.user_id = p.id and a.started_at > now() - interval '1 year' and app.can_see(p.id, a.visibility)));
  end if;
  if (open_ ->> 'records')::boolean then
    result := result || jsonb_build_object('records', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'sport', r.sport, 'label', r.label, 'kind', r.kind,
        'value', r.value, 'date', app.iso(r.date), 'verified', r.verified) order by r.date desc)
      from (select distinct on (o.sport, o.label) o.* from public.personal_records o where o.user_id = p.id
        order by o.sport, o.label, case when o.kind = 'time' then o.value else -o.value end, o.verified desc) r), '[]'));
  end if;
  if (open_ ->> 'resume')::boolean then
    result := result || jsonb_build_object('resume', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', r.id, 'kind', r.kind, 'title', r.title,
        'start', app.iso(r.starts_at), 'end', app.iso(r.ends_at), 'resultSec', r.result_sec,
        'placing', r.place)) order by r.starts_at desc)
      from public.resume_items r where r.user_id = p.id), '[]'));
  end if;
  if (open_ ->> 'medals')::boolean then
    result := result || jsonb_build_object('medalIds', coalesce((
      select jsonb_agg(m.medal_id order by m.earned_at desc) from public.user_medals m where m.user_id = p.id), '[]'));
  end if;
  if (open_ ->> 'recommendations')::boolean then
    result := result || jsonb_build_object('recommendations', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'authorId', r.author_id, 'text', r.text,
        'createdAt', app.iso(r.created_at), 'author', app.card(a)) order by r.created_at desc)
      from public.recommendations r join public.profiles a on a.id = r.author_id
      where r.user_id = p.id and a.status = 'active' and a.id <> all (v.hidden)), '[]'));
  end if;
  if mine then
    result := result || jsonb_build_object('onboarded', p.onboarded, 'status', p.status,
      'age', (select app.age(birth_date) from public.profile_private where id = p.id),
      'hasBirthDate', exists (select from public.profile_private where id = p.id and birth_date is not null),
      'isStaff', exists (select from app.staff where user_id = p.id));
  end if;
  return result;
end $$;
create function rpc.my_streak() returns int
language sql stable security definer set search_path = '' as $$ select app.streak(auth.uid()); $$;
-- Only what is still worth something: a reversal erases both lines.
create function rpc.my_xp() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'reason', reason, 'amount', total,
    'createdAt', app.iso(created_at)) order by created_at desc), '[]')
  from (
    select min(id::text) as id, reason, sum(amount) as total, min(created_at) as created_at
    from public.xp_entries where user_id = auth.uid()
    group by reason, source_id having sum(amount) > 0
    order by min(created_at) desc limit 500
  ) x;
$$;

-- Closest first: city, neighborhood, sports, times and level in common.
create function rpc.suggestions(in_city public.city_id default null, with_sport public.sport_id default null,
  at_level public.level default null, after text default null, max_rows int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); me public.profiles; found_ jsonb; size int := least(greatest(max_rows, 1), 50);
begin
  select * into me from public.profiles where id = v.id;
  with ranked as (
    select p, (p.city = me.city)::int * 3 + (p.neighborhood = me.neighborhood)::int * 2
      + 2 * (select count(*) from unnest(p.sports) s where s = any (me.sports))
      + (p.times && me.times)::int + (p.level = me.level)::int as affinity
    from public.profiles p
    where p.onboarded and p.status = 'active' and p.id <> v.id
      and p.id <> all (v.hidden) and p.id <> all (v.connected) and p.id <> all (v.muted)
      and (in_city is null or p.city = in_city) and (with_sport is null or with_sport = any (p.sports))
      and (at_level is null or p.level = at_level)
      and not exists (select from public.connections c where c.low_id = least(p.id, v.id)
        and c.high_id = greatest(p.id, v.id) and c.requested_by = p.id)
  ), page as (
    select p, affinity, row_number() over (order by affinity desc, (p).id) as n from ranked
    where after is null or (affinity, (p).id::text) < (split_part(after, '_', 1)::int, '')
      or (affinity = split_part(after, '_', 1)::int and (p).id::text > split_part(after, '_', 2))
    order by affinity desc, (p).id limit size + 1
  )
  select jsonb_build_object(
    'items', coalesce(jsonb_agg(app.person(p, v) order by n) filter (where n <= size), '[]'),
    'nextCursor', max(affinity || '_' || (p).id) filter (where n = size and (select count(*) from page) > size))
  into found_ from page;
  return found_;
end $$;
create function rpc.my_network(wanted text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  select coalesce(jsonb_agg(app.person(p, v) order by p.name), '[]') into result
  from public.profiles p
  where p.status = 'active' and p.id <> all (v.hidden) and case wanted
    when 'connected' then p.id = any (v.connected)
    when 'received' then p.id in (select requested_by from public.connections
      where v.id in (low_id, high_id) and requested_by <> v.id and accepted_at is null)
    when 'sent' then p.id in (select case when low_id = v.id then high_id else low_id end from public.connections
      where requested_by = v.id and accepted_at is null)
    when 'muted' then p.id = any (v.muted) else false end;
  -- The blocked ones are seen by nobody else, but the person needs to find them to unblock.
  if wanted = 'blocked' then
    select coalesce(jsonb_agg(app.person(p, v) order by b.created_at desc), '[]') into result
    from public.blocks b join public.profiles p on p.id = b.blocked_id where b.blocker_id = v.id;
  end if;
  return result;
end $$;

/* ---------- Workouts ---------- */

create function app.activity_json(a public.activities) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', a.id, 'userId', a.user_id, 'sport', a.sport,
    'title', a.title, 'description', a.description, 'startedAt', app.iso(a.started_at),
    'durationSec', a.duration_sec, 'distanceKm', a.distance_km, 'elevationM', a.elevation_m,
    'avgHr', a.avg_hr, 'maxHr', a.max_hr, 'calories', a.calories, 'sets', a.sets,
    'volumeKg', a.volume_kg, 'matches', a.matches, 'stations', a.stations,
    'neighborhood', a.neighborhood, 'recordLabel', a.record_label, 'photos', a.photos,
    'source', a.source, 'visibility', a.visibility));
$$;
create function rpc.activities(person uuid default null, since timestamptz default null, max_rows int default 200)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); owner uuid := coalesce(person, auth.uid()); result jsonb;
begin
  if owner <> v.id and not app.can_see(owner, 'public') then perform app.fail('not_found'); end if;
  if not app.can_see_section(owner, 'activity') then return '[]'; end if;
  select coalesce(jsonb_agg(app.activity_json(a) order by a.started_at desc), '[]') into result
  from (
    select * from public.activities a where a.user_id = owner
      and (since is null or a.started_at >= since)
      and (owner = v.id or a.visibility = 'public' or (a.visibility = 'connections' and owner = any (v.connected)))
    order by a.started_at desc limit least(greatest(max_rows, 1), 1000)
  ) a;
  return result;
end $$;

/* ---------- Communities ---------- */

create function app.community_json(c public.communities) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', c.id, 'name', c.name, 'kind', c.kind, 'sports', c.sports,
    'city', c.city, 'neighborhood', c.neighborhood, 'description', c.description, 'rules', c.rules,
    'isPrivate', c.is_private, 'founderId', coalesce(c.founder_id::text, 'none'), 'cover', c.cover,
    'moderatorIds', '[]'::jsonb, 'memberIds', '[]'::jsonb, 'memberCount', c.member_count,
    'activeMembers', 1, 'points', 0, 'previousPosition', 1));
$$;
-- With the place in the ranking of the city, which is computed once for the whole list.
create function app.communities_json(ids uuid[], v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with chosen as (
    select c from public.communities c
    where c.id = any (ids) and (c.state = 'visible' or c.founder_id = v.id)
  ), ranked as (
    select r.* from (select distinct (c).city as city from chosen) x, app.city_ranking(x.city) r
  )
  select coalesce(jsonb_agg(app.community_json(c) || jsonb_build_object(
    'activeMembers', coalesce(r.active_members, 1), 'points', coalesce(r.points, 0),
    'pointsPerMember', round(coalesce(r.points_per_member, 0), 2),
    'position', coalesce(r."position", 1), 'previousPosition', coalesce(s.position, r."position", 1),
    'change', coalesce(s.position - r."position", 0),
    'role', m.role, 'isPending', m.id is not null and m.role is null,
    'memberIds', case when m.role is null then '[]'::jsonb else jsonb_build_array(v.id) end,
    'moderatorIds', case when x.inside then (select coalesce(jsonb_agg(user_id), '[]')
      from public.community_members where community_id = (c).id and role = 'moderator') else '[]'::jsonb end,
    'pendingCount', case when m.role in ('founder', 'moderator') then (select count(*)
      from public.community_members where community_id = (c).id and state = 'pending') else 0 end,
    'people', case when x.inside then (
      select coalesce(jsonb_agg(app.card(p)), '[]') from (
        select p.* from public.community_members o join public.profiles p on p.id = o.user_id
        where o.community_id = (c).id and o.state = 'active' and p.status = 'active' and p.id <> all (v.hidden)
        order by p.id = v.id desc, p.id = any (v.connected) desc, o.role, o.joined_at limit 8) p)
      else '[]'::jsonb end
  ) order by array_position(ids, (c).id)), '[]')
  from chosen
  left join ranked r on r.community_id = (c).id
  left join lateral (select position from public.community_rank_snapshots
    where community_id = (c).id and week < app.local_day(now()) order by week desc limit 1) s on true
  left join lateral (select user_id as id, case when state = 'active' then role end as role
    from public.community_members where community_id = (c).id and user_id = v.id) m on true
  cross join lateral (select not (c).is_private or m.role is not null as inside) x;
$$;
create function rpc.communities(in_city public.city_id default null, with_sport public.sport_id default null,
  mine boolean default false, after int default 0) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); ids uuid[];
begin
  select array(
    select c.id from public.communities c
    left join public.community_members m on m.community_id = c.id and m.user_id = v.id and m.state = 'active'
    where (c.state = 'visible' or c.founder_id = v.id)
      and (in_city is null or c.city = in_city) and (with_sport is null or with_sport = any (c.sports))
      and (not mine or m.user_id is not null)
      and (c.founder_id is null or c.founder_id <> all (v.hidden) or m.user_id is not null)
    order by c.member_count desc, c.id limit 60 offset greatest(after, 0)) into ids;
  return app.communities_json(ids, v);
end $$;
create function rpc.get_community(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare found_ jsonb;
begin
  found_ := app.communities_json(array[id], app.scope()) -> 0;
  if found_ is null then perform app.fail('not_found'); end if;
  return found_;
end $$;
create function rpc.city_ranking(city public.city_id) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object(
    'community', app.community_json(c) || jsonb_build_object('activeMembers', r.active_members, 'points', r.points,
      'previousPosition', coalesce(s.position, r."position")),
    'position', r."position", 'change', coalesce(s.position - r."position", 0), 'points', r.points,
    'pointsPerMember', round(r.points_per_member, 2)) order by r."position"), '[]') into result
  from (select * from app.city_ranking(city_ranking.city) order by "position" limit 100) r
  join public.communities c on c.id = r.community_id
  left join lateral (select position from public.community_rank_snapshots
    where community_id = c.id and week < app.local_day(now()) order by week desc limit 1) s on true;
  return result;
end $$;
-- Active members with their points, or who is waiting for an answer.
create function rpc.community_people(community uuid, wanted text default 'active') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  if wanted = 'pending' then
    if coalesce(app.role_in(community), 'member') = 'member' then return '[]'; end if;
    select coalesce(jsonb_agg(jsonb_build_object('user', app.card(p), 'points', 0, 'role', 'member')
      order by m.joined_at), '[]') into result
    from public.community_members m join public.profiles p on p.id = m.user_id
    where m.community_id = community and m.state = 'pending' and p.status = 'active' and p.id <> all (v.hidden);
    return result;
  end if;
  if not app.can_see_inside(community) then return '[]'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('user', app.card(p), 'points', x.points, 'role', x.role)
    order by x.points desc, p.name), '[]') into result
  from (
    select t.user_id, round(t.points)::int as points, m.role from app.member_points(community) t
    join public.community_members m on m.community_id = community and m.user_id = t.user_id
    order by t.points desc limit 200
  ) x join public.profiles p on p.id = x.user_id
  where p.status = 'active' and p.id <> all (v.hidden);
  return result;
end $$;

/* ---------- Challenges ---------- */

create function app.challenge_json(c public.challenges) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'communityId', c.community_id, 'title', c.title,
    'description', c.description, 'sport', c.sport, 'unit', c.unit, 'goal', c.goal,
    'communityGoal', c.community_goal, 'startsAt', app.iso(c.starts_at), 'endsAt', app.iso(c.ends_at),
    'progress', '[]'::jsonb);
$$;
create function app.challenge_view(c public.challenges, v app.viewer, top int default 50) returns jsonb
language sql stable security definer set search_path = '' as $$
  with done as materialized (
    select p.user_id, p.completed_at, app.challenge_progress(c.id, p.user_id) as value
    from public.challenge_participants p where p.challenge_id = c.id
  ), mine as (select * from done where user_id = v.id)
  select app.challenge_json(c) || jsonb_build_object(
    'community', (select app.community_json(o) || jsonb_build_object('memberIds',
      case when exists (select from public.community_members m where m.community_id = o.id and m.user_id = v.id
        and m.state = 'active') then jsonb_build_array(v.id) else '[]'::jsonb end)
      from public.communities o where o.id = c.community_id),
    'communityProgress', (select round(coalesce(sum(value), 0), 1) from done),
    'joined', exists (select from mine), 'myProgress', coalesce((select round(value, 1) from mine), 0),
    'isDone', coalesce((select completed_at is not null from mine), false),
    'isShared', exists (select from public.posts p where p.author_id = v.id and p.challenge_id = c.id),
    'isOver', c.ends_at < now(),
    'ranking', (select coalesce(jsonb_agg(jsonb_build_object('user', app.card(p), 'value', round(d.value, 1))
        order by d.value desc, p.name), '[]')
      from (select * from done order by user_id = v.id desc, value desc limit top) d
      join public.profiles p on p.id = d.user_id
      where p.status = 'active' and p.id <> all (v.hidden)));
$$;
create function rpc.challenges(community uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  -- Without a community: what is under way in mine and, after them, in the open ones of my city.
  select coalesce(jsonb_agg(app.challenge_view(c, v, 3) order by mine desc, ends_at), '[]') into result
  from (
    select c, c.ends_at, m.user_id is not null as mine
    from public.challenges c join public.communities o on o.id = c.community_id
    left join public.community_members m on m.community_id = o.id and m.user_id = v.id and m.state = 'active'
    where o.state = 'visible' and (not o.is_private or m.user_id is not null)
      and case when community is not null then c.community_id = community
        else c.ends_at > now() - interval '7 days' and (m.user_id is not null
          or o.city = (select city from public.profiles where id = v.id)) end
    order by m.user_id is not null desc, c.ends_at desc limit 40
  ) x;
  return result;
end $$;
create function rpc.get_challenge(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); c public.challenges;
begin
  select * into c from public.challenges x where x.id = get_challenge.id;
  if c.id is null or not app.can_see_inside(c.community_id) then perform app.fail('not_found'); end if;
  return app.challenge_view(c, v);
end $$;

/* ---------- Events ---------- */

create function app.event_json(e public.events) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', e.id, 'name', e.name, 'sport', e.sport, 'city', e.city,
    'neighborhood', e.neighborhood, 'venue', e.venue, 'startsAt', app.iso(e.starts_at),
    'endsAt', app.iso(e.ends_at), 'distance', e.distance, 'level', coalesce(e.level::text, 'all'),
    'description', e.description, 'rules', e.rules, 'kit', e.kit, 'communityId', e.community_id,
    'capacity', e.capacity, 'goingIds', '[]'::jsonb, 'goingCount', e.going_count, 'featured', e.featured,
    'elevationM', e.elevation_m, 'uphill', e.uphill, 'lat', e.lat, 'lng', e.lng,
    'isCancelled', e.cancelled_at is not null,
    'lots', (select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'price', l.price_cents / 100.0,
        'soldOut', l.taken >= l.quantity or e.going_count >= e.capacity) order by l.position)
      from public.event_lots l where l.event_id = e.id)));
$$;
create function app.event_view(e public.events, v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app.event_json(e) || jsonb_build_object(
    'isGoing', r.user_id is not null, 'registeredLotId', r.lot_id,
    'isSaved', exists (select from public.saved_events where user_id = v.id and event_id = e.id),
    'checkedInAt', (select app.iso(created_at) from public.event_checkins where event_id = e.id and user_id = v.id),
    'isCheckInShared', exists (select from public.posts where author_id = v.id and event_id = e.id and type = 'checkin'),
    'canManage', app.runs_event(e.id),
    'connectionsGoing', (select coalesce(jsonb_agg(app.card(p) order by p.name), '[]')
      from public.event_rsvps o join public.profiles p on p.id = o.user_id
      where o.event_id = e.id and o.user_id = any (v.connected) and p.status = 'active'),
    'organizer', (select app.community_json(c) from public.communities c where c.id = e.community_id))
  from (select 1) one left join public.event_rsvps r on r.event_id = e.id and r.user_id = v.id;
$$;
create function rpc.events(in_city public.city_id default null, with_sport public.sport_id default null,
  free_only boolean default false, connections_only boolean default false, agenda boolean default false,
  after text default null, max_rows int default 60) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb; size int := least(greatest(max_rows, 1), 100);
begin
  with page as (
    select e, row_number() over (order by e.starts_at, e.id) as n
    from public.events e join public.communities c on c.id = e.community_id
    left join public.community_members m on m.community_id = c.id and m.user_id = v.id and m.state = 'active'
    left join public.event_rsvps r on r.event_id = e.id and r.user_id = v.id
    where (e.state = 'visible' or e.created_by = v.id) and (not c.is_private or m.user_id is not null or r.user_id is not null)
      and (e.created_by is null or e.created_by <> all (v.hidden) or r.user_id is not null)
      and case when agenda then r.user_id is not null
          or exists (select from public.saved_events s where s.event_id = e.id and s.user_id = v.id)
        else e.cancelled_at is null and e.starts_at >= app.local_day(now())::timestamp at time zone 'America/Sao_Paulo' end
      and (in_city is null or e.city = in_city) and (with_sport is null or e.sport = with_sport)
      and (not free_only or exists (select from public.event_lots l where l.event_id = e.id and l.price_cents = 0))
      and (not connections_only or exists (select from public.event_rsvps o where o.event_id = e.id
        and o.user_id = any (v.connected)))
      and (after is null or (e.starts_at, e.id) > (split_part(after, '_', 1)::timestamptz, split_part(after, '_', 2)::uuid))
    order by e.starts_at, e.id limit size + 1
  )
  select jsonb_build_object('items', coalesce(jsonb_agg(app.event_view(e, v) order by n) filter (where n <= size), '[]'),
    'nextCursor', max((e).starts_at || '_' || (e).id) filter (where n = size and (select count(*) from page) > size))
  into result from page;
  return result;
end $$;
create function rpc.get_event(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); e public.events;
begin
  select * into e from public.events x where x.id = get_event.id;
  if e.id is null or not app.can_see_event(e.id) then perform app.fail('not_found'); end if;
  return app.event_view(e, v);
end $$;
create function rpc.event_people(event uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  if not app.can_see_event(event) then perform app.fail('not_found'); end if;
  select coalesce(jsonb_agg(app.card(p)), '[]') into result from (
    select p.* from public.event_rsvps r join public.profiles p on p.id = r.user_id
    where r.event_id = event and p.status = 'active' and p.id <> all (v.hidden)
    order by p.id = v.id desc, p.id = any (v.connected) desc, r.created_at limit 200) p;
  return result;
end $$;

/* ---------- Feed ---------- */

create function app.news_json(n public.news) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', n.id, 'section', n.section, 'title', n.title, 'summary', n.summary,
    'source', n.source, 'url', n.url, 'minutes', n.minutes, 'publishedAt', app.iso(n.published_at),
    'sport', n.sport, 'isDemo', false);
$$;
create function app.post_view(p public.posts, v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', p.id, 'type', p.type, 'authorId', p.author_id,
      'createdAt', app.iso(p.created_at), 'editedAt', app.iso(p.edited_at), 'text', p.text,
      'kudosCount', p.kudos_count, 'title', p.title, 'sport', p.sport,
      'images', case when p.type = 'photo' then p.images end, 'activityId', p.activity_id,
      'eventId', p.event_id, 'communityId', p.community_id, 'challengeId', p.challenge_id,
      'newsId', p.news_id, 'points', p.points,
      'withIds', case when p.type = 'checkin' then '[]'::jsonb end,
      'reaction', k.reaction, 'commentCount', p.comment_count, 'author', app.card(p.author_id),
      'isUnderReview', case when p.state <> 'visible' then true end,
      'activity', (select app.activity_json(a) from public.activities a where a.id = p.activity_id),
      'event', (select app.event_json(e) from public.events e where e.id = p.event_id),
      'news', (select app.news_json(n) from public.news n where n.id = p.news_id),
      'community', (select app.community_json(c) from public.communities c
        where c.id = coalesce(p.community_id, (select community_id from public.events where id = p.event_id))),
      'companions', case when p.type = 'checkin' then (select coalesce(jsonb_agg(app.card(o)), '[]')
        from public.profiles o where o.id = any (p.with_ids) and o.status = 'active' and o.id <> all (v.hidden)) end))
    || jsonb_build_object('isMine', p.author_id = v.id, 'hasKudos', k.user_id is not null,
      'isSaved', exists (select from public.saved_posts where user_id = v.id and post_id = p.id))
  from (select 1) one left join public.post_kudos k on k.post_id = p.id and k.user_id = v.id;
$$;
create function app.posts_json(found_ public.posts[], v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(app.post_view(found_[n], v) order by n), '[]')
  from generate_subscripts(found_, 1) n;
$$;

-- "Seguindo": what the circle posted, by date.
create function app.following_page(v app.viewer, before_at timestamptz, before_id uuid, size int)
returns setof public.posts
language sql stable security definer set search_path = '' as $$
  select p.* from (
    select a.id, a.id = v.id or a.id = any (v.connected) as close_
    from public.profiles a
    where a.id = any (v.connected || v.following || v.id) and a.status = 'active'
      and a.id <> all (v.hidden) and a.id <> all (v.muted)
  ) a cross join lateral (
    select * from public.posts p
    where p.author_id = a.id and p.state = 'visible' and (p.created_at, p.id) < (before_at, before_id)
      and (p.visibility = 'public' or a.close_)
      and not exists (select from public.hidden_posts h where h.user_id = v.id and h.post_id = p.id)
      and (p.event_id is null or app.can_see_event(p.event_id))
      and (p.community_id is null or app.can_see_inside(p.community_id))
      and (p.activity_id is null or app.can_see_section(p.author_id, 'activity'))
    order by p.created_at desc, p.id desc limit size
  ) p order by p.created_at desc, p.id desc limit size;
$$;
-- "Para você": newest first, with a push measured in hours. A connection is worth 12, a sport in
-- common 6, the same city 3, and kudos and comments up to 6.
-- It goes back in blocks of 300 and ranks inside each one: ranking everything at once would leave
-- out for ever whoever came after a post with a big push. The mark is score_id_block.
create function rpc.feed(tab text default 'forYou', after text default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v app.viewer := app.scope();
  me public.profiles;
  size constant int := 12;
  page public.posts[];
  marks text[];
  -- Microseconds in whole numbers: a mark must come back exactly as it left.
  bound bigint := coalesce(split_part(after, '_', 1)::bigint, 9223372036854775807);
  bound_id uuid := coalesce(split_part(after, '_', 2), 'ffffffff-ffff-ffff-ffff-ffffffffffff')::uuid;
  block timestamptz := case when tab <> 'following' and after is not null
    then 'epoch'::timestamptz + split_part(after, '_', 3)::bigint * interval '1 microsecond' else 'infinity' end;
  next_block timestamptz;
  oldest timestamptz := case when after is null then 'infinity'
    else 'epoch'::timestamptz + bound * interval '1 microsecond' end;
begin
  if tab = 'following' then
    select array_agg(p), array_agg(round(extract(epoch from p.created_at) * 1000000)::bigint || '_' || p.id) into page, marks
    from app.following_page(v, oldest, bound_id, size + 1) p;
  else
    select * into me from public.profiles where id = v.id;
    select min(created_at) into next_block from (select created_at from public.posts p where p.state = 'visible' and p.visibility = 'public'
      and p.created_at < block order by p.created_at desc limit 300) b having count(*) = 300;
    select array_agg(x.p order by x.score desc, (x.p).id desc), array_agg(x.score || '_' || (x.p).id order by x.score desc, (x.p).id desc)
    into page, marks from (
      select p, round(1000000 * (extract(epoch from p.created_at)
        + case when p.author_id = any (v.connected) then 43200 else 0 end
        + case when coalesce(p.sport, t.sport) = any (me.sports) then 21600 else 0 end
        + case when a.city = me.city then 10800 else 0 end
        + least(21600, 3600 * ln((1 + p.kudos_count + 2 * p.comment_count)::numeric))))::bigint as score
      from (
        (select * from public.posts p where p.state = 'visible' and p.visibility = 'public'
          and p.created_at < block and p.created_at >= coalesce(next_block, '-infinity') order by p.created_at desc, p.id desc limit 300)
        union
        (select * from app.following_page(v, block, '00000000-0000-0000-0000-000000000000', 300) f where f.created_at >= coalesce(next_block, '-infinity'))
      ) p
      join public.profiles a on a.id = p.author_id and a.status = 'active'
      left join public.activities t on t.id = p.activity_id
      where p.author_id <> all (v.hidden) and p.author_id <> all (v.muted)
        and not exists (select from public.hidden_posts h where h.user_id = v.id and h.post_id = p.id)
        and (p.event_id is null or app.can_see_event(p.event_id))
        and (p.community_id is null or app.can_see_inside(p.community_id))
        and (p.activity_id is null or app.can_see_section(p.author_id, 'activity'))
    ) x where (x.score, (x.p).id) < (bound, bound_id);
  end if;
  return jsonb_build_object('items', app.posts_json(page[1:size], v),
    'nextCursor', case when cardinality(page) > size then marks[size] || case when tab = 'following' then '' else '_' || case when block = 'infinity' then '9000000000000000' else round(extract(epoch from block) * 1000000)::bigint::text end end
      when tab <> 'following' and next_block is not null then '9000000000000000_ffffffff-ffff-ffff-ffff-ffffffffffff_' || round(extract(epoch from next_block) * 1000000)::bigint end);
end $$;
create function rpc.get_post(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); p public.posts;
begin
  select * into p from public.posts x where x.id = get_post.id;
  if p.id is null or not app.can_see_post(p.id) then perform app.fail('not_found'); end if;
  return app.post_view(p, v);
end $$;
create function rpc.posts_by(person uuid default null, community uuid default null, saved boolean default false)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); page public.posts[]; team public.communities;
begin
  if community is not null then
    if not app.can_see_inside(community) then return '[]'; end if;
    select * into team from public.communities where id = community;
    page := array(select p from public.posts p left join public.activities t on t.id = p.activity_id
      where p.created_at > now() - interval '90 days' and p.author_id <> all (v.hidden) and p.author_id <> all (v.muted)
        and (p.community_id = community
          or p.event_id in (select id from public.events where community_id = community)
          or (p.author_id in (select user_id from public.community_members where community_id = community and state = 'active')
            and coalesce(p.sport, t.sport) = any (team.sports)))
        and app.can_see_post(p.id)
        and not exists (select from public.hidden_posts h where h.user_id = v.id and h.post_id = p.id)
      order by p.created_at desc limit 24);
  elsif saved then
    page := array(select p from public.saved_posts s join public.posts p on p.id = s.post_id
      where s.user_id = v.id and app.can_see_post(p.id) order by s.created_at desc limit 60);
  else
    if person is not null and person <> v.id and not app.can_see(person, 'public') then perform app.fail('not_found'); end if;
    page := array(select p from public.posts p where p.author_id = coalesce(person, v.id) and app.can_see_post(p.id)
      order by p.created_at desc limit 60);
  end if;
  return app.posts_json(page, v);
end $$;
create function rpc.get_activity(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); a public.activities; p public.posts; near public.activities; result jsonb;
begin
  select * into a from public.activities x where x.id = get_activity.id;
  if a.id is null or not app.can_see(a.user_id, a.visibility) or not app.can_see_section(a.user_id, 'activity') then
    perform app.fail('not_found');
  end if;
  select * into p from public.posts x where x.activity_id = a.id;
  select * into near from public.activities x
  where x.user_id = v.id and x.id <> a.id and x.sport = a.sport and (a.user_id <> v.id or x.started_at < a.started_at)
  order by abs(coalesce(x.distance_km, x.duration_sec) / coalesce(a.distance_km, a.duration_sec) - 1) <= 0.15 desc,
    x.started_at desc limit 1;
  result := app.activity_json(a) || jsonb_build_object('author', app.card(a.user_id), 'isMine', a.user_id = v.id,
    'kudosFrom', (select coalesce(jsonb_agg(app.card(o)), '[]') from (
      select o.* from public.post_kudos k join public.profiles o on o.id = k.user_id
      where k.post_id = p.id and o.status = 'active' and o.id <> all (v.hidden)
      order by o.id = v.id desc, o.id = any (v.connected) desc, k.created_at desc limit 12) o));
  if p.id is not null and app.can_see_post(p.id) then
    result := result || jsonb_build_object('post', app.post_view(p, v));
  end if;
  if near.id is not null then result := result || jsonb_build_object('previous', app.activity_json(near)); end if;
  -- The route: whole for the owner, without the beginning and the end for the others, if shared.
  return result || coalesce((select jsonb_strip_nulls(jsonb_build_object('route',
      case when a.user_id = v.id then r.points when r.is_shared then r.shared_points end,
      'isRouteShared', case when a.user_id = v.id then r.is_shared end))
    from public.activity_routes r where r.activity_id = a.id), '{}');
end $$;
create function rpc.comments(post uuid, after text default null, max_rows int default 100) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb; size int := least(greatest(max_rows, 1), 100);
begin
  if not app.can_see_post(post) then perform app.fail('not_found'); end if;
  with page as (
    select c, row_number() over (order by c.created_at, c.id) as n from public.comments c
    join public.profiles a on a.id = c.author_id and (a.status = 'active' or a.id = v.id)
    where c.post_id = post and c.author_id <> all (v.hidden) and (c.state = 'visible' or c.author_id = v.id)
      and (after is null or (c.created_at, c.id) > (split_part(after, '_', 1)::timestamptz, split_part(after, '_', 2)::uuid))
    order by c.created_at, c.id limit size + 1
  )
  select jsonb_build_object('items', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', (c).id,
      'postId', (c).post_id, 'authorId', (c).author_id, 'text', (c).text, 'createdAt', app.iso((c).created_at),
      'editedAt', app.iso((c).edited_at), 'likes', (c).likes_count, 'replyToId', (c).reply_to_id,
      'author', app.card((c).author_id), 'isMine', (c).author_id = v.id,
      'isLiked', exists (select from public.comment_likes l where l.comment_id = (c).id and l.user_id = v.id)))
      order by n) filter (where n <= size), '[]'),
    'nextCursor', max((c).created_at || '_' || (c).id) filter (where n = size and (select count(*) from page) > size))
  into result from page;
  return result;
end $$;
create function rpc.stories() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  select coalesce(jsonb_agg(story order by (story ->> 'isMine')::boolean desc, (story ->> 'seen')::boolean, last desc), '[]')
  into result from (
    select max(f.created_at) as last, jsonb_build_object('userId', f.user_id, 'author', app.card(f.user_id),
      'isMine', f.user_id = v.id, 'seen', bool_and(w.user_id is not null),
      'frames', jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', f.id, 'sport', f.sport, 'text', f.text,
        'createdAt', app.iso(f.created_at), 'photo', f.photo, 'gradient', f.gradient)) order by f.created_at)) as story
    from public.story_frames f join public.profiles a on a.id = f.user_id and a.status = 'active'
    left join public.story_views w on w.frame_id = f.id and w.user_id = v.id
    where f.expires_at > now() and (f.state = 'visible' or f.user_id = v.id)
      and f.user_id = any (v.connected || v.following || v.id)
      and f.user_id <> all (v.hidden) and f.user_id <> all (v.muted)
    group by f.user_id
  ) s;
  return result;
end $$;

/* ---------- Conversations ---------- */

create function app.message_view(m public.messages, v app.viewer, seen_until timestamptz) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', m.id, 'threadId', m.thread_id, 'authorId', m.author_id,
    'text', m.text, 'createdAt', app.iso(m.created_at), 'author', app.card(m.author_id),
    'attachment', case when m.attachment_id is not null then
      jsonb_build_object('kind', m.attachment_kind, 'id', m.attachment_id) end,
    'isMine', m.author_id = v.id, 'isSeen', m.author_id = v.id and coalesce(seen_until >= m.created_at, false),
    'reaction', (select reaction from public.message_reactions r where r.message_id = m.id and r.user_id = v.id),
    'reactions', (select jsonb_agg(reaction) from public.message_reactions r where r.message_id = m.id and r.user_id <> v.id),
    -- Only what this person may see, whoever shared it.
    'activity', case when m.attachment_kind = 'activity' then (select app.activity_json(a) from public.activities a
      where a.id = m.attachment_id and app.can_see(a.user_id, a.visibility)) end,
    'event', case when m.attachment_kind = 'event' then (select app.event_json(e) from public.events e
      where e.id = m.attachment_id and app.can_see_event(e.id)) end,
    'post', case when m.attachment_kind = 'post' then (select app.post_view(p, v) from public.posts p
      where p.id = m.attachment_id and app.can_see_post(p.id)) end,
    'community', case when m.attachment_kind = 'community' then (select app.community_json(c) from public.communities c
      where c.id = m.attachment_id and app.can_see_community(c.id)) end));
$$;
create function app.thread_json(t public.threads, m public.thread_members, v app.viewer) returns jsonb
language sql stable security definer set search_path = '' as $$
  with others as (
    select p from public.thread_members o join public.profiles p on p.id = o.user_id
    where o.thread_id = t.id and o.user_id <> v.id and p.id <> all (v.hidden) order by o.joined_at limit 30
  )
  select jsonb_strip_nulls(jsonb_build_object('id', t.id, 'communityId', t.community_id,
    'isRequest', m.state = 'pending',
    'memberIds', jsonb_build_array(v.id) || coalesce((select jsonb_agg((p).id) from others), '[]'),
    'members', coalesce((select jsonb_agg(app.card(p)) from others), '[]'),
    'title', coalesce((select name from public.communities where id = t.community_id),
      (select (p).name from others limit 1), 'Conta excluída'),
    'unread', (select count(*) from public.messages x where x.thread_id = t.id and x.author_id <> v.id
      and x.created_at > m.last_read_at and x.state = 'visible' and x.author_id <> all (v.hidden))));
$$;
create function rpc.threads() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb;
begin
  select coalesce(jsonb_agg(app.thread_json(t, m, v) || jsonb_build_object('lastMessage', app.message_view(x, v, null))
    order by t.last_message_at desc), '[]') into result
  from public.thread_members m join public.threads t on t.id = m.thread_id
  cross join lateral (select * from public.messages x where x.thread_id = t.id and x.author_id <> all (v.hidden)
    and (x.state = 'visible' or x.author_id = v.id) order by x.created_at desc, x.id desc limit 1) x
  where m.user_id = v.id
    -- A conversation with a blocked person disappears for both.
    and (t.direct_key is null or not exists (select from public.thread_members o
      where o.thread_id = t.id and o.user_id = any (v.hidden)));
  return result;
end $$;
create function rpc.get_thread(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); t public.threads; m public.thread_members;
begin
  select * into m from public.thread_members x where x.thread_id = get_thread.id and x.user_id = v.id;
  if m.user_id is null then perform app.fail('not_found'); end if;
  select * into t from public.threads x where x.id = get_thread.id;
  if t.direct_key is not null and exists (select from public.thread_members o where o.thread_id = t.id
    and o.user_id = any (v.hidden)) then perform app.fail('not_found'); end if;
  return app.thread_json(t, m, v);
end $$;
-- The newest first in the search, the oldest first in the answer. `before` brings the previous ones.
create function rpc.messages(thread uuid, before text default null, max_rows int default 40) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb; seen_until timestamptz; size int := least(greatest(max_rows, 1), 100);
begin
  if not app.is_in_thread(thread) then perform app.fail('not_found'); end if;
  select max(last_read_at) into seen_until from public.thread_members where thread_id = thread and user_id <> v.id
    and state = 'active';
  with page as (
    select m, row_number() over (order by m.created_at desc, m.id desc) as n from public.messages m
    where m.thread_id = thread and m.author_id <> all (v.hidden) and (m.state = 'visible' or m.author_id = v.id)
      and (before is null or (m.created_at, m.id) < (split_part(before, '_', 1)::timestamptz, split_part(before, '_', 2)::uuid))
    order by m.created_at desc, m.id desc limit size + 1
  )
  select jsonb_build_object('items', coalesce(jsonb_agg(app.message_view(m, v, seen_until) order by n desc)
      filter (where n <= size), '[]'),
    'nextCursor', max((m).created_at || '_' || (m).id) filter (where n = size and (select count(*) from page) > size))
  into result from page;
  return result;
end $$;

/* ---------- Notifications, search and Pulse ---------- */

create function rpc.notifications(before text default null, max_rows int default 50) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb; size int := least(greatest(max_rows, 1), 100);
begin
  with page as (
    select n as item, row_number() over (order by n.created_at desc, n.id desc) as k from public.notifications n
    left join public.profiles a on a.id = n.actor_id
    where n.user_id = v.id and (n.actor_id is null or (a.status = 'active' and a.id <> all (v.hidden)))
      and (before is null or (n.created_at, n.id) < (split_part(before, '_', 1)::timestamptz, split_part(before, '_', 2)::uuid))
    order by n.created_at desc, n.id desc limit size + 1
  )
  select jsonb_build_object('items', coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', (item).id,
      'kind', (item).kind, 'actorId', (item).actor_id, 'text', (item).text, 'href', (item).href,
      'createdAt', app.iso((item).created_at), 'read', (item).read_at is not null,
      'actor', (select app.person(p, v) from public.profiles p where p.id = (item).actor_id))) order by k)
      filter (where k <= size), '[]'),
    'nextCursor', max((item).created_at || '_' || (item).id) filter (where k = size and (select count(*) from page) > size))
  into result from page;
  return result;
end $$;
-- `sports`: the ones whose name matches what was typed, which only the app knows.
create function rpc.search(query text, sports public.sport_id[] default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); q text := app.words(query); me public.profiles; result jsonb;
begin
  if length(trim(query)) < 2 then
    return '{"people":[],"communities":[],"events":[],"posts":[]}';
  end if;
  select * into me from public.profiles where id = v.id;
  result := jsonb_build_object(
    'people', (select coalesce(jsonb_agg(app.person(p, v) order by p.id = any (v.connected) desc,
        p.search like substr(q, 2) desc, p.city = me.city desc, p.name), '[]')
      from (select * from public.profiles p where p.onboarded and p.status = 'active' and p.id <> v.id
        and p.id <> all (v.hidden) and (p.search like q or p.sports && search.sports)
        order by p.search like q desc, p.city = me.city desc limit 20) p),
    'communities', app.communities_json(array(select c.id from public.communities c
      where c.state = 'visible' and (c.search like q or c.sports && search.sports)
        and (c.founder_id is null or c.founder_id <> all (v.hidden))
      order by c.search like q desc, c.member_count desc limit 12), v),
    'events', (select coalesce(jsonb_agg(app.event_view(e, v) order by e.starts_at), '[]')
      from (select e.* from public.events e where e.state = 'visible' and e.cancelled_at is null
        and e.ends_at > now() and (e.search like q or e.sport = any (search.sports)) and app.can_see_event(e.id)
        and (e.created_by is null or e.created_by <> all (v.hidden))
        order by e.starts_at limit 12) e),
    'posts', app.posts_json(array(select p from (
        select p from public.posts p where p.state = 'visible' and p.search like q
        order by p.created_at desc limit 100) x
      where (p).author_id <> all (v.muted) and app.can_see_post((p).id)
        and not exists (select from public.hidden_posts h where h.user_id = v.id and h.post_id = (p).id)
      limit 20), v));
  return result;
end $$;
create function rpc.remember_search(query text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); clean text := left(trim(query), 80);
begin
  if me is null then perform app.fail('signed_out'); end if;
  if clean = '' then return; end if;
  delete from public.search_history h where h.user_id = me and app.plain(h.query) = app.plain(clean);
  insert into public.search_history (user_id, query) values (me, clean);
  delete from public.search_history h where h.user_id = me and h.query not in (
    select o.query from public.search_history o where o.user_id = me order by o.created_at desc limit 8);
end $$;
-- Real numbers only. A trend needs at least 20 workouts in each half, so one person never shows up.
create function rpc.pulse() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); me public.profiles;
begin
  select * into me from public.profiles where id = v.id;
  return jsonb_build_object(
    'sellingOut', (select coalesce(jsonb_agg(app.event_view(e, v) order by e.going_count::real / e.capacity desc), '[]')
      from (select e.* from public.events e join public.communities c on c.id = e.community_id
        where e.state = 'visible' and e.cancelled_at is null and e.starts_at > now() and not c.is_private
          and e.city = me.city and e.going_count < e.capacity and e.going_count * 2 >= e.capacity
          and (e.created_by is null or e.created_by <> all (v.hidden))
        order by e.going_count::real / e.capacity desc limit 4) e),
    'trends', (select coalesce(jsonb_agg(jsonb_build_object('sport', sport, 'change', change) order by change desc), '[]')
      from (select a.sport, round(100.0 * count(*) filter (where a.started_at > now() - interval '30 days')
          / count(*) filter (where a.started_at <= now() - interval '30 days') - 100)::int as change
        from public.activities a join public.profiles p on p.id = a.user_id and p.city = me.city
        where a.started_at > now() - interval '60 days' and a.visibility = 'public'
        group by a.sport having count(*) filter (where a.started_at > now() - interval '30 days') >= 20
          and count(*) filter (where a.started_at <= now() - interval '30 days') >= 20
          and count(distinct a.user_id) >= 10) t),
    'news', (select coalesce(jsonb_agg(app.news_json(n) order by n.published_at desc), '[]')
      from (select * from public.news where is_published and published_at <= now()
        order by published_at desc limit 30) n));
end $$;
create function rpc.get_news(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare n public.news;
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  select * into n from public.news x where x.id = get_news.id and x.is_published and x.published_at <= now();
  if n.id is null then perform app.fail('not_found'); end if;
  return app.news_json(n);
end $$;
-- Who followed and connected in the last year, by day, for the chart of the insights.
create function rpc.my_followers() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(app.iso(created_at) order by created_at), '[]')
  from public.follows where followed_id = auth.uid() and created_at > now() - interval '1 year';
$$;
create function rpc.is_pro() returns boolean
language sql stable security definer set search_path = '' as $$ select app.is_pro(auth.uid()); $$;

revoke execute on all functions in schema app from anon;
revoke execute on all functions in schema rpc from anon;
select app.expose();
