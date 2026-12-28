-- Steps in the workouts, the hours that each person chooses to train, and what was wrong when
-- registering a workout.

/* ---------- Hours to train ---------- */

-- Not used here: a new value only works after this migration ends.
alter type public.training_time add value 'afternoon' after 'lunch';
alter table public.profiles drop constraint profiles_times_check;
alter table public.profiles add constraint profiles_times_check
  check (cardinality(times) <= 5 and app.is_list(times));

-- [{"days": [2, 4], "from": "14:00", "to": "16:00"}]. Monday is 1.
create function app.is_schedule(slots jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(slots) <> 'array' then false
    when jsonb_array_length(slots) > 10 then false
    else not exists (
      select from jsonb_array_elements(slots) slot where not coalesce(case
        when jsonb_typeof(slot) <> 'object' or jsonb_typeof(slot -> 'days') <> 'array' then false
        else slot - 'days' - 'from' - 'to' = '{}'
          and jsonb_array_length(slot -> 'days') between 1 and 7
          and not exists (select from jsonb_array_elements(slot -> 'days') day where day::text !~ '^[1-7]$')
          and (select count(distinct day) = count(*) from jsonb_array_elements(slot -> 'days') day)
          and slot ->> 'from' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          and slot ->> 'to' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
          and (slot ->> 'from') collate "C" < (slot ->> 'to') collate "C"
        end, false)
    ) end;
$$;
alter table public.profiles add column schedule jsonb not null default '[]' check (app.is_schedule(schedule));
-- Written by the person, and nobody reads it from the table: the day and the hour when somebody
-- trains tell where they are. Others see `times`, and rpc.get_user gives the rest to the owner.
grant update (schedule) on public.profiles to authenticated;

/* ---------- Workouts ---------- */

alter table public.activities add column steps int check (steps between 1 and 200000);

create or replace function app.activity_json(a public.activities) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', a.id, 'userId', a.user_id, 'sport', a.sport,
    'title', a.title, 'description', a.description, 'startedAt', app.iso(a.started_at),
    'durationSec', a.duration_sec, 'distanceKm', a.distance_km, 'steps', a.steps, 'elevationM', a.elevation_m, 'sets', a.sets,
    'volumeKg', a.volume_kg, 'matches', a.matches, 'stations', a.stations,
    'neighborhood', a.neighborhood, 'recordLabel', a.record_label, 'photos', a.photos,
    'source', a.source, 'visibility', a.visibility)
    || case when a.user_id = auth.uid()
      then jsonb_build_object('avgHr', a.avg_hr, 'maxHr', a.max_hr, 'calories', a.calories) else '{}' end);
$$;

create or replace function rpc.publish_activity(id uuid, input jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
end $$;

/* ---------- Profile ---------- */

create or replace function rpc.get_user(person uuid default null) returns jsonb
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
        'steps', coalesce(sum(a.steps), 0),
        'hours', round(coalesce(sum(a.duration_sec), 0) / 3600.0),
        -- Half an hour is not one hour. `hours` stays whole for the pages that are already open.
        'minutes', round(coalesce(sum(a.duration_sec), 0) / 60.0),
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
    result := result || jsonb_build_object('onboarded', p.onboarded, 'status', p.status, 'schedule', p.schedule,
      'age', (select app.age(birth_date) from public.profile_private where id = p.id),
      'hasBirthDate', exists (select from public.profile_private where id = p.id and birth_date is not null),
      'isStaff', exists (select from app.staff where user_id = p.id));
  end if;
  return result;
end $$;

revoke execute on function app.is_schedule(jsonb) from public, anon;
grant execute on function app.is_schedule(jsonb) to authenticated, service_role;
select app.expose();
