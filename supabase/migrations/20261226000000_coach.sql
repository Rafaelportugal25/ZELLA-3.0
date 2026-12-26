/* The coach. The function of the server calls the model; everything it may read and what it leaves
   behind is decided here. The model has no way to write in the plan: it proposes, the person applies. */

insert into app.settings values
  -- Dollars. The prices are the ones of the model in COACH_MODEL, for each million tokens.
  ('coach', '{"perMinute": 6, "perDay": 60, "monthlyUsd": 20, "personMonthlyUsd": 0.5,
    "inputUsd": 0.10, "outputUsd": 0.50, "cacheReadUsd": 0.01, "cacheWriteUsd": 0.125}');

alter table public.coach_messages
  -- Who answered: the model, the rules of the plan when it was out, or the fixed words of safety.
  add column source text check (source in ('model', 'rules', 'fixed')),
  -- What the plan was made from: another level or another goal make the proposal old.
  add column basis text,
  -- The plan this proposal was made on is the one of this moment.
  add column changed_at timestamptz not null default now();

-- What each answer cost. Stays without the person when the account goes.
create table app.coach_usage (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  source text not null,
  model text,
  calls int not null default 0,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cache_read_tokens int not null default 0,
  cache_write_tokens int not null default 0,
  -- Millionths of a dollar.
  micros bigint not null default 0
);
create index on app.coach_usage (created_at);
create index on app.coach_usage (user_id, created_at);
alter table app.coach_usage enable row level security;
grant select, insert on app.coach_usage to service_role;

create function app.local_time(moment timestamptz) returns text
language sql stable set search_path = '' as $$
  select to_char(moment at time zone 'America/Sao_Paulo', 'YYYY-MM-DD"T"HH24:MI:SS');
$$;
create function app.has_consent(person uuid, what text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.consents
    where user_id = person and kind = what and revoked_at is null);
$$;

-- The least the coach needs: no name, no e-mail, no title somebody typed.
create function app.coach_facts(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'now', app.local_time(now()),
    'sports', p.sports, 'level', p.level, 'times', p.times, 'goal', p.goal_kind,
    'race', case when p.goal_kind = 'race' and coalesce(e.starts_at, p.goal_date) is not null then
      jsonb_build_object('date', app.local_time(coalesce(e.starts_at, p.goal_date)),
        'sport', coalesce(e.sport, p.sports[1])) end,
    'since', app.local_time(p.created_at),
    'recovery', (select h.recovery from health.health_days h
      where h.user_id = person and h.day = app.local_day(now()) and h.recovery is not null
      order by h.is_estimated limit 1),
    'workouts', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'sport', a.sport,
        'startedAt', app.local_time(a.started_at), 'durationSec', a.duration_sec))
      from public.activities a where a.user_id = person and a.started_at > now() - interval '30 days'), '[]'),
    'days', coalesce((select jsonb_object_agg(d.day, jsonb_build_object('isDone', d.is_done,
        'locked', d.locked, 'isChanged', d.is_changed, 'hasWorkout', d.has_workout, 'workout', d.workout))
      from public.plan_days d where d.user_id = person
        and d.day between app.local_day(now()) - 1 and app.local_day(now()) + 14), '{}'))
  from public.profiles p left join public.events e on e.id = p.goal_event_id and e.cancelled_at is null
  where p.id = person;
$$;

create function app.plan_basis(person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select md5(concat_ws('|', sports, level, times, goal_kind, goal_event_id, goal_date)) from public.profiles where id = person;
$$;
create function app.month_start() returns timestamptz
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
$$;

-- A question: who asks, whether they may, what the coach may know, and how much was already spent.
create function rpc.coach_ask(message text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); limits jsonb := app.setting('coach'); asked uuid; history jsonb;
  month timestamptz := app.month_start();
begin
  if not app.is_pro(me) then perform app.fail('not_allowed'); end if;
  if not app.has_consent(me, 'health') then perform app.fail('consent'); end if;
  if length(trim(message)) not between 1 and 1000 then perform app.fail('invalid'); end if;
  -- A change of the plan that is being saved ends first, or the answer would be about the old one.
  perform app.lock_person(me);
  perform app.hit('coach', (limits ->> 'perMinute')::int, interval '1 minute');
  perform app.hit('coach_day', (limits ->> 'perDay')::int, interval '1 day');
  select coalesce(jsonb_agg(jsonb_build_object('isMine', h.is_mine, 'text', h.text) order by h.created_at, h.is_mine desc), '[]')
  into history from (select * from public.coach_messages
    where user_id = me and created_at > now() - interval '1 day' order by created_at desc, is_mine limit 6) h;
  insert into public.coach_messages (user_id, is_mine, text, basis) values (me, true, trim(message), app.plan_basis(me))
  returning id into asked;
  return jsonb_build_object('id', asked, 'facts', app.coach_facts(me), 'history', history,
    'isOverBudget',
      (select coalesce(sum(micros), 0) from app.coach_usage where created_at >= month)
        >= (limits ->> 'monthlyUsd')::numeric * 1000000
      or (select coalesce(sum(micros), 0) from app.coach_usage where user_id = me and created_at >= month)
        >= (limits ->> 'personMonthlyUsd')::numeric * 1000000);
end $$;

-- A message that says there is danger, Pro or not: help is not sold. Only the function of the server
-- calls this, after it saw the danger. Null when nothing is to be kept: no consent, or too many.
create function app.coach_say(person uuid, message text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare asked uuid;
begin
  perform app.lock_person(person);
  if not app.has_consent(person, 'health') or (select count(*) >= 200 from public.coach_messages
    where user_id = person and created_at > now() - interval '1 day') then return null; end if;
  insert into public.coach_messages (user_id, is_mine, text) values (person, true, left(trim(message), 1000))
  returning id into asked;
  return asked;
end $$;
create function public.coach_say(person uuid, message text) returns uuid
language sql security invoker set search_path = '' as $$ select app.coach_say(person, message); $$;
revoke execute on function public.coach_say(uuid, text), app.coach_say(uuid, text) from public, anon, authenticated;
grant execute on function public.coach_say(uuid, text), app.coach_say(uuid, text) to service_role;

-- Only the function of the server answers.
create function app.coach_answer(person uuid, question uuid, answer text, change jsonb, source text, usage jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare asked public.coach_messages; prices jsonb := app.setting('coach'); u jsonb := coalesce(usage, '{}');
  tokens int[] := array[coalesce((u ->> 'input')::int, 0), coalesce((u ->> 'output')::int, 0),
    coalesce((u ->> 'cacheRead')::int, 0), coalesce((u ->> 'cacheWrite')::int, 0)];
begin
  insert into app.coach_usage (user_id, source, model, calls, input_tokens, output_tokens,
    cache_read_tokens, cache_write_tokens, micros)
  values (person, source, u ->> 'model', coalesce((u ->> 'calls')::int, 0), tokens[1], tokens[2], tokens[3], tokens[4],
    ceil(tokens[1] * (prices ->> 'inputUsd')::numeric + tokens[2] * (prices ->> 'outputUsd')::numeric
      + tokens[3] * (prices ->> 'cacheReadUsd')::numeric + tokens[4] * (prices ->> 'cacheWriteUsd')::numeric));
  -- The person may have cleared the conversation while the coach was thinking.
  perform app.lock_person(person);
  select * into asked from public.coach_messages where id = question and user_id = person;
  if not found then return; end if;
  insert into public.coach_messages (user_id, is_mine, text, change, state, source, changed_at, basis)
  values (person, false, left(answer, 4000), change, case when change is not null then 'pending' end, source,
    asked.created_at, asked.basis);
end $$;
create function public.coach_answer(person uuid, question uuid, answer text, change jsonb, source text, usage jsonb)
returns void language sql security invoker set search_path = '' as $$
  select app.coach_answer(person, question, answer, change, source, usage);
$$;
revoke execute on function public.coach_answer(uuid, uuid, text, jsonb, text, jsonb),
  app.coach_answer(uuid, uuid, text, jsonb, text, jsonb) from public, anon, authenticated;
grant execute on function public.coach_answer(uuid, uuid, text, jsonb, text, jsonb),
  app.coach_answer(uuid, uuid, text, jsonb, text, jsonb) to service_role;

create function app.change_days(change jsonb) returns table (day date, workout jsonb)
language sql immutable set search_path = '' as $$
  -- Written at noon in Greenwich, so the first ten letters are the day.
  select left(d ->> 'date', 10)::date, nullif(d -> 'after', 'null') from jsonb_array_elements(change -> 'days') d;
$$;

-- The plan moved since the proposal, so its rules were checked on another plan.
create function app.is_old_change(m public.coach_messages) returns boolean
language sql stable security definer set search_path = '' as $$
  select (select min(c.day) from app.change_days(m.change) c) < app.local_day(now())
    or m.changed_at < now() - interval '1 day'
    or m.basis is distinct from app.plan_basis(m.user_id)
    -- The recovery of today may have arrived after the proposal.
    or exists (select from app.change_days(m.change) c join health.health_days h on h.user_id = m.user_id and h.day = c.day
      where c.day = app.local_day(now()) and h.recovery <= 33 and (c.workout ->> 'zone')::int >= 4)
    or m.id is distinct from (select l.id from public.coach_messages l
      where l.user_id = m.user_id and l.change is not null order by l.created_at desc, l.id desc limit 1)
    or exists (select from public.plan_days d where d.user_id = m.user_id and d.updated_at > m.changed_at
      and d.day >= (select min(c.day) - 6 from app.change_days(m.change) c)
      and d.day <= (select max(c.day) + 6 from app.change_days(m.change) c))
    or (m.change -> 'goal' is null and exists (select from app.change_days(m.change) c
      where exists (select from public.plan_days d where d.user_id = m.user_id and d.day = c.day and (d.locked or d.is_done))
        or exists (select from public.activities a where a.user_id = m.user_id and app.local_day(a.started_at) = c.day)));
$$;

create function rpc.coach_messages() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
    'id', m.id, 'isMine', m.is_mine, 'text', m.text, 'createdAt', app.iso(m.created_at),
    'source', m.source, 'state', m.state,
    'status', case when m.change is null then null
      when m.state = 'applied' then case when m.id = (select c.message_id from public.coach_changes c
        where c.user_id = m.user_id order by c.applied_at desc, c.message_id limit 1) then 'applied' else 'kept' end
      when app.is_old_change(m) then 'expired' else m.state end))
      -- A day of rest is a null that must arrive.
      || case when m.change is null then '{}' else jsonb_build_object('change', m.change) end
    order by m.created_at, m.is_mine desc), '[]')
  from (select * from public.coach_messages where user_id = auth.uid()
    order by created_at desc, is_mine limit 60) m;
$$;

create function rpc.coach_apply(message uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); m public.coach_messages; before jsonb; goal jsonb; today date := app.local_day(now());
begin
  if not app.is_pro(me) then perform app.fail('not_allowed'); end if;
  perform app.lock_person(me);
  select * into m from public.coach_messages
  where id = message and user_id = me and change is not null and state <> 'applied' for update;
  if not found or app.is_old_change(m) then perform app.fail('not_allowed'); end if;
  if m.change -> 'goal' is not null then
    select jsonb_build_object('kind', goal_kind, 'eventId', goal_event_id, 'date', goal_date)
    into goal from public.profiles where id = me;
    select coalesce(jsonb_agg(jsonb_build_object('day', day, 'workout', workout, 'isChanged', is_changed, 'hasWorkout', true)), '[]')
    into before from public.plan_days
    where user_id = me and day >= today and has_workout and not locked and not is_done;
    -- The plan is made again for the race, so older changes ahead give way to it.
    update public.plan_days set has_workout = false, workout = null, is_changed = false
    where user_id = me and day >= today and has_workout and not locked and not is_done;
    update public.profiles set goal_kind = 'race', goal_event_id = null,
      goal_date = (m.change -> 'goal' ->> 'date')::timestamptz where id = me;
  else
    select jsonb_agg(jsonb_build_object('day', c.day, 'workout', d.workout,
      'isChanged', coalesce(d.is_changed, false), 'hasWorkout', coalesce(d.has_workout, false)))
    into before from app.change_days(m.change) c
    left join public.plan_days d on d.user_id = me and d.day = c.day;
    insert into public.plan_days (user_id, day, has_workout, workout, is_changed)
    select me, c.day, true, c.workout, true from app.change_days(m.change) c
    on conflict (user_id, day) do update
    set has_workout = true, workout = excluded.workout, is_changed = true;
  end if;
  insert into public.coach_changes (message_id, user_id, before)
  values (m.id, me, jsonb_build_object('days', before, 'goal', goal));
  update public.coach_messages set state = 'applied' where id = m.id;
end $$;

create function rpc.coach_undo(message uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); last public.coach_changes; goal jsonb;
begin
  perform app.lock_person(me);
  select * into last from public.coach_changes where user_id = me order by applied_at desc, message_id limit 1 for update;
  if last.message_id is distinct from message then perform app.fail('not_allowed'); end if;
  -- What was done, locked or changed by hand after it stays.
  update public.plan_days d
  set has_workout = (b ->> 'hasWorkout')::boolean, workout = nullif(b -> 'workout', 'null'),
    is_changed = (b ->> 'isChanged')::boolean
  from jsonb_array_elements(last.before -> 'days') b
  where d.user_id = me and d.day = (b ->> 'day')::date and not d.is_done and not d.locked
    and case when nullif(last.before -> 'goal', 'null') is not null then not d.has_workout
      else d.has_workout and d.workout is not distinct from (select c.workout from public.coach_messages m,
        app.change_days(m.change) c where m.id = message and c.day = d.day) end;
  goal := nullif(last.before -> 'goal', 'null');
  if goal is not null then
    update public.profiles set goal_kind = (goal ->> 'kind')::public.goal_kind,
      -- An event that went away in between stays away.
      goal_event_id = (select id from public.events where id = (goal ->> 'eventId')::uuid),
      goal_date = (goal ->> 'date')::timestamptz where id = me;
  end if;
  delete from public.coach_changes where message_id = message;
  update public.coach_messages set state = 'undone', changed_at = now() where id = message;
end $$;

create function rpc.coach_clear() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  perform app.lock_person(auth.uid());
  delete from public.coach_messages where user_id = auth.uid();
end $$;
create function rpc.has_consent(kind text) returns boolean
language sql stable security definer set search_path = '' as $$ select app.has_consent(auth.uid(), kind); $$;

-- Taking the yes back also erases the conversation: people tell the coach about their health.
create or replace function rpc.set_consent(kind text, version text, granted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  perform app.lock_person(auth.uid());
  update public.consents c set revoked_at = now()
  where c.user_id = auth.uid() and c.kind = set_consent.kind and c.revoked_at is null;
  if granted then
    insert into public.consents (user_id, kind, version) values (auth.uid(), kind, left(version, 20));
  elsif kind = 'health' then
    delete from health.health_days where user_id = auth.uid();
    delete from health.device_connections where user_id = auth.uid();
    delete from public.coach_messages where user_id = auth.uid();
  end if;
end $$;

/* People like this one, for Pro. Only averages, of a group big enough not to tell who is in it, and only
   of what each one shows to everybody: with enough false accounts an average would give a person away. */
create function rpc.peers() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; is_local boolean; result jsonb; least constant int := 20;
begin
  if not app.is_pro(auth.uid()) then perform app.fail('not_allowed'); end if;
  perform app.hit('peers', 60, interval '1 hour');
  select * into me from public.profiles where id = auth.uid();
  with alike as materialized (
    select p.id, p.city = me.city as is_near from public.profiles p
    where p.onboarded and p.status = 'active' and p.id <> me.id and p.level = me.level
      and me.sports[1] = any (p.sports) and p.created_at < now() - interval '30 days'
      and app.section_visibility(p.id, 'activity') = 'public'
    order by p.city = me.city desc, p.id limit 5000
  ), totals as (
    select a.id, a.is_near, count(*) as workouts, sum(w.duration_sec) / 3600.0 as hours, coalesce(sum(w.distance_km), 0) as km
    from alike a join public.activities w on w.user_id = a.id
      and w.started_at > now() - interval '1 year' and w.visibility = 'public'
    group by a.id, a.is_near
  ), chosen as (
    select t.*, near.enough from totals t, (select count(*) filter (where is_near) >= least as enough from totals) near
    where t.is_near or not near.enough
  ), ten as (
    select r.user_id, min(r.value) as value from public.personal_records r
    where r.sport = 'run' and r.label = '10 km' and r.user_id in (select id from chosen)
      and app.section_visibility(r.user_id, 'records') = 'public' group by r.user_id
  )
  select case when count(*) < least then null else jsonb_build_object(
    'count', count(*), 'isLocal', bool_or(c.enough), 'workouts', round(avg(c.workouts)), 'hours', round(avg(c.hours)),
    'km', round(avg(c.km)), 'tenK', (select case when count(*) >= least then round(avg(value), -1) end from ten)) end
  into result from chosen c;
  return result;
end $$;

do $$
declare body text := pg_get_functiondef('rpc.export_data()'::regprocedure); mark text := '(''app'', ''sellers'', ''user_id'')';
begin
  if position(mark in body) = 0 then raise exception 'export_data changed'; end if;
  execute replace(body, mark, '(''app'', ''coach_usage'', ''user_id''), ' || mark);
end $$;

-- The lists did not match what the hourly check asks for.
drop index public.event_orders_refund_wanted_at_idx;
create index event_orders_to_refund on public.event_orders (refund_wanted_at)
where refund_wanted_at is not null and state in ('paid', 'failed');
create index event_orders_to_reverse on public.event_orders (tried_at) where state in ('disputed', 'refunded');

revoke execute on all functions in schema app from anon;
revoke execute on function app.coach_facts(uuid), app.has_consent(uuid, text), app.is_old_change(public.coach_messages),
  app.change_days(jsonb), app.plan_basis(uuid), app.month_start(), app.local_time(timestamptz) from public, anon, authenticated;
select app.expose();
