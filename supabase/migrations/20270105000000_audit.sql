-- What an audit of the 14 usual ways in found (security/04-AUDITORIA-14-FALHAS.md). Each one has its attack in
-- supabase/tests/96_audit.test.sql.

/* ---------- Money ---------- */

-- The payout of somebody suspended, or of an event under review, waits; so does the one of a community taken away.
-- Erasing the account took the event or its owner away, and the wait with it. Before `leave_communities`, by the name: that one erases the events.
create function app.hold_payouts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.event_orders o set refund_wanted_at = now(), refund_reason = 'event_removed'
  from public.events e join public.communities c on c.id = e.community_id
  where e.id = o.event_id and o.state in ('paid', 'disputed')
    and o.stripe_transfer_id is null and o.refund_wanted_at is null
    and ((e.created_by = old.id and (old.status <> 'active' or e.state <> 'visible' or c.state <> 'visible'))
      -- Who received the community from the one who left.
      or (c.founder_id = old.id and c.state <> 'visible'));
  return old;
end $$;
revoke execute on function app.hold_payouts() from public, anon, authenticated;
create trigger hold_payouts before delete on public.profiles for each row execute function app.hold_payouts();

create or replace function app.can_pay_out(o public.event_orders) returns boolean
language sql stable security definer set search_path = '' as $$
  select o.state = 'paid' and o.refund_wanted_at is null and o.stripe_transfer_id is null and o.stripe_charge_id is not null
    and o.seller_account is not null and (o.transfer_claimed_at is null or o.transfer_claimed_at < now() - interval '10 minutes')
    -- Three days after the end: time to complain before the money leaves.
    and coalesce(o.event_ended_at, (select e.ends_at from public.events e join public.communities c on c.id = e.community_id and c.state = 'visible'
      -- Under review, removed or of somebody suspended: the money waits.
      where e.id = o.event_id and e.cancelled_at is null and e.state = 'visible' and not exists (select from public.profiles p
        where p.id = e.created_by and p.status <> 'active'))) < now() - interval '3 days';
$$;
-- And what waits because the community was taken away goes back too, after the time to appeal.
create or replace function app.refund_removed() returns void
language sql security definer set search_path = '' as $$
  update public.event_orders o set refund_wanted_at = now(), refund_reason = 'event_removed'
  from public.events e join public.communities c on c.id = e.community_id
  where e.id = o.event_id and o.state in ('paid', 'disputed') and o.refund_wanted_at is null
    and ((e.state = 'removed' and (select max(a.created_at) from public.moderation_actions a
        where a.target = 'event' and a.target_id = e.id) < now() - interval '30 days')
      or (c.state = 'removed' and o.stripe_transfer_id is null and (select max(a.created_at) from public.moderation_actions a
        where a.target = 'community' and a.target_id = c.id) < now() - interval '30 days'));
$$;
create or replace function app.keep_orders() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.ends_at > now() or old.cancelled_at is not null or old.state <> 'visible' then
    update public.event_orders set refund_wanted_at = now(), refund_reason = 'event_cancelled'
    where event_id = old.id and state in ('paid', 'disputed') and refund_wanted_at is null;
  else
    update public.event_orders set event_ended_at = old.ends_at where event_id = old.id;
  end if;
  return old;
end 
$$;

-- Who asked for the money back does not come in, and the two at the same time are one after the other.
create or replace function rpc.check_in(event uuid, code text default null, lat double precision default null,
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
  perform 1 from public.events where id = event for update;
  select exists (select from public.event_lots where event_id = event and price_cents > 0) into is_paid;
  if is_paid and not exists (select from public.event_orders where event_id = event and user_id = me and state = 'paid'
      and refund_wanted_at is null)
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
end 
$$;

-- The free days are once for each e-mail, and erasing the account does not start again. Only a code of the address
-- is kept, for a year: it does not say which address it was.
create table app.trials (
  email_hash bytea primary key,
  used_at timestamptz not null default now()
);
alter table app.trials enable row level security;
-- "ana+1@…" is the same box as "ana@…", and Gmail does not see the dots.
create function app.box_hash(email text) returns bytea
language sql stable security definer set search_path = '' as $$
  select app.email_hash(case when host in ('gmail.com', 'googlemail.com') then replace(name, '.', '') || '@gmail.com' else name || '@' || host end)
  from (select split_part(split_part(lower(trim(email)), '@', 1), '+', 1) as name, split_part(lower(trim(email)), '@', 2) as host) x;
$$;
-- The address may have changed since, and the year counts from the day the account goes.
create function app.keep_trial() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.email <> '' and exists (select from public.entitlements where user_id = old.id) then
    insert into app.trials (email_hash) values (app.box_hash(old.email)) on conflict (email_hash) do update set used_at = now();
  end if;
  return old;
end $$;
create trigger keep_trial before delete on auth.users for each row execute function app.keep_trial();
revoke execute on function app.box_hash(text), app.keep_trial() from public, anon, authenticated;
create function app.had_trial(person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.entitlements where user_id = person)
    or exists (select from app.trials t join auth.users u on t.email_hash = app.box_hash(u.email) where u.id = person);
$$;
revoke execute on function app.had_trial(uuid) from public, anon, authenticated;

create or replace function app.payer(person uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('customer', (select stripe_id from app.customers where user_id = person),
    'isPro', app.is_pro(person), 'open', coalesce(app.setting('pro_open') = 'true', false), 'offer', app.setting('pro_offer'),
    -- The free days are for who never had them.
    'hadPro', app.had_trial(person),
    'subscriptions', (select coalesce(jsonb_agg(external_id), '[]') from public.entitlements
      where user_id = person and provider = 'stripe' and status not in ('canceled', 'incomplete_expired')),
    'seller', (select stripe_account from app.sellers where user_id = person));
$$;

create or replace function rpc.pro_offer() returns jsonb
language sql stable security definer set search_path = '' as $$
  -- The free days are for who never had Pro.
  select case when app.setting('pro_open') = 'true' then app.setting('pro_offer')
    || case when app.had_trial(auth.uid()) then '{"trialDays": 0}'::jsonb else '{}' end end;
$$;

create or replace function app.clean_up() returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.rate_limits where window_start < now()
    - case when action like 'request:%' then interval '31 days' else interval '2 days' end;
  delete from public.story_frames f where f.expires_at < now() - interval '1 day'
    and not exists (select from public.reports r where r.target = 'story' and r.target_id = f.id and r.state = 'open');
  -- Both sides erased their accounts.
  delete from public.threads t where t.direct_key is not null
    and not exists (select from public.thread_members m where m.thread_id = t.id);
  delete from public.notifications where created_at < now() - interval '90 days';
  delete from app.underage_attempts where allowed_from <= app.local_day(now());
  delete from app.trials where used_at < now() - interval '1 year';
  delete from public.community_rank_snapshots where week < app.local_day(now()) - 60;
  update public.profiles set status = 'active', suspended_until = null
  where status = 'suspended' and suspended_until < now();
end 
$$;

/* ---------- Numbers ---------- */

-- "Not a number" passes `value > 0`, and one of them broke the comparison of everybody.
delete from public.personal_records where value = 'NaN' or value > 1000000;
alter table public.personal_records add constraint personal_records_value_max check (value <= 1000000);
-- Only times that a person can do, between 25 minutes and 4 hours, enter the average of the 10 km.
create or replace function rpc.peers() returns jsonb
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
    where r.sport = 'run' and r.label = '10 km' and r.value between 1500 and 14400 and r.user_id in (select id from chosen)
      and app.section_visibility(r.user_id, 'records') = 'public' group by r.user_id
  )
  select case when count(*) < least then null else jsonb_build_object(
    'count', count(*), 'isLocal', bool_or(c.enough), 'workouts', round(avg(c.workouts)), 'hours', round(avg(c.hours)),
    'km', round(avg(c.km)), 'tenK', (select case when count(*) >= least then round(avg(value), -1) end from ten)) end
  into result from chosen c;
  return result;
end 
$$;

/* ---------- What is not for everybody ---------- */

-- The records that the others see: what the person typed, and the best of the workouts that they may know about. The
-- table keeps only the best of all, and that one may be private, or taken away by the team.
create function app.open_records(person uuid) returns setof public.personal_records
language sql stable security definer set search_path = '' as $$
  select r.* from public.personal_records r where r.user_id = person and r.activity_id is null
  union all
  select r.id, person, r.sport, r.label, r.kind, best.value, best.started_at, best.source = 'watch', best.id
  from (values ('5 km', 5.0), ('10 km', 10.0), ('21 km', 21.0975), ('42 km', 42.195)) race (label, km)
  -- One that the person erased is not told either.
  join public.personal_records r on r.user_id = person and r.sport = 'run' and r.label = race.label and r.activity_id is not null,
  lateral (
    select a.id, a.started_at, a.source, round(a.duration_sec * race.km / a.distance_km, 0) as value
    from public.activities a
    where a.user_id = person and a.sport = 'run' and a.visibility <> 'private' and not app.is_held(a.id)
      and a.distance_km >= race.km * 0.995 and a.distance_km < race.km * 1.1
    order by a.duration_sec / a.distance_km, a.started_at limit 1
  ) best;
$$;
revoke execute on function app.open_records(uuid) from public, anon, authenticated;
-- The record of a workout told when it was, to the minute, even with the workout closed. A private one is not told,
-- and of any other the others see the day.
create or replace function app.get_user(person uuid default null) returns jsonb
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
        'value', r.value, 'date', app.iso(case when mine then r.date
          else (date_trunc('day', r.date at time zone 'America/Sao_Paulo') + interval '12 hours') at time zone 'America/Sao_Paulo' end),
        'verified', r.verified) order by r.date desc)
      from (select distinct on (o.sport, o.label) o.* from (
          select * from public.personal_records where mine and user_id = p.id
          union all select * from app.open_records(p.id) where not mine) o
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
end 
$$;

-- Erasing only the post brought the workout back after the team took it away. The whole workout can still be erased.
create or replace function rpc.delete_post(id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  delete from public.posts p where p.id = delete_post.id and p.author_id = me
    and (p.state = 'visible' or p.activity_id is null);
  if not found then perform app.fail('not_found'); end if;
end 
$$;

-- A workout inside a message follows the section too, not only the workout.
create or replace function app.message_view(m public.messages, v app.viewer, seen_until timestamptz) returns jsonb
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
      where a.id = m.attachment_id and app.can_see(a.user_id, a.visibility)
        and app.can_see_section(a.user_id, 'activity')
        and (a.user_id = v.id or not app.is_held(a.id))) end,
    'event', case when m.attachment_kind = 'event' then (select app.event_json(e) from public.events e
      where e.id = m.attachment_id and app.can_see_event(e.id)) end,
    'post', case when m.attachment_kind = 'post' then (select app.post_view(p, v) from public.posts p
      where p.id = m.attachment_id and app.can_see_post(p.id)) end,
    'community', case when m.attachment_kind = 'community' then (select app.community_json(c) from public.communities c
      where c.id = m.attachment_id and app.can_see_community(c.id)) end));
$$;

create or replace function rpc.send_message(id uuid, thread uuid, body text, attachment jsonb default null) returns void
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
    when 'activity' then exists (select from public.activities a where a.id = item and app.can_see(a.user_id, a.visibility)
      and app.can_see_section(a.user_id, 'activity') and (a.user_id = me or not app.is_held(a.id)))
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
end 
$$;

-- The events of a community that was taken away went on in the lists, with its name and its text.
create or replace function rpc.events(in_city public.city_id default null, with_sport public.sport_id default null,
  free_only boolean default false, connections_only boolean default false, agenda boolean default false,
  after text default null, max_rows int default 60, of_community uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); result jsonb; size int := least(greatest(max_rows, 1), 100);
begin
  with page as (
    select e, row_number() over (order by e.starts_at, e.id) as n
    from public.events e join public.communities c on c.id = e.community_id
    left join public.community_members m on m.community_id = c.id and m.user_id = v.id and m.state = 'active'
    left join public.event_rsvps r on r.event_id = e.id and r.user_id = v.id
    where (e.state = 'visible' or e.created_by = v.id) and (c.state = 'visible' or c.founder_id = v.id
        -- Who paid finds what was paid for.
        or exists (select from public.event_orders o where o.event_id = e.id and o.user_id = v.id and o.state in ('paid', 'disputed')))
      and (not c.is_private or m.user_id is not null or r.user_id is not null)
      and (e.created_by is null or e.created_by <> all (v.hidden) or r.user_id is not null)
      and case when agenda then r.user_id is not null
          or exists (select from public.saved_events s where s.event_id = e.id and s.user_id = v.id)
        else e.cancelled_at is null and e.starts_at >= app.local_day(now())::timestamp at time zone 'America/Sao_Paulo' end
      and (of_community is null or e.community_id = of_community)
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
end 
$$;

create or replace function rpc.pulse() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); me public.profiles;
begin
  select * into me from public.profiles where id = v.id;
  return jsonb_build_object(
    'sellingOut', (select coalesce(jsonb_agg(app.event_view(e, v) order by e.going_count::real / e.capacity desc), '[]')
      from (select e.* from public.events e join public.communities c on c.id = e.community_id
        where e.state = 'visible' and c.state = 'visible' and e.cancelled_at is null and e.starts_at > now() and not c.is_private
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
end 
$$;

/* ---------- Dates that no screen can read ---------- */

-- A year of five digits passed: one event in the year 10000 closed the list of events of the whole city, and sent in a
-- message, the inbox of whoever received it. Also "infinity", in the profile of who wrote it.
do $$ declare c record; begin
  for c in select * from (values ('events', 'starts_at'), ('events', 'ends_at'), ('challenges', 'starts_at'),
    ('challenges', 'ends_at'), ('activities', 'started_at'), ('profiles', 'goal_date'), ('personal_records', 'date'),
    ('resume_items', 'starts_at'), ('resume_items', 'ends_at'), ('plan_days', 'day'), ('plan_days', 'updated_at'),
    ('notifications', 'read_at'), ('story_views', 'created_at'), ('saved_posts', 'created_at'), ('saved_events', 'created_at'),
    ('hidden_posts', 'created_at'), ('mutes', 'created_at'), ('paywall_claims', 'created_at'), ('user_prefs', 'updated_at')
  ) t (table_, column_)
  loop
    execute format('alter table public.%I add constraint %I check (%I >= ''1900-01-01'' and %I < ''2100-01-01'')',
      c.table_, c.table_ || '_' || c.column_ || '_range', c.column_, c.column_);
  end loop;
end $$;

create or replace function rpc.create_event(id uuid, input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app.require_me();
  community uuid := (input ->> 'communityId')::uuid;
  price int := round(coalesce((input ->> 'price')::numeric, 0) * 100);
  starts timestamptz := (input ->> 'startsAt')::timestamptz;
begin
  if exists (select from public.events e where e.id = create_event.id and e.created_by = me) then return id; end if;
  if app.role_in(community) is distinct from 'founder' then perform app.fail('not_allowed'); end if;
  if starts not between now() and now() + interval '2 years' then perform app.fail('invalid'); end if;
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
end 
$$;

create or replace function rpc.create_challenge(id uuid, input jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me(); community uuid := (input ->> 'communityId')::uuid; goal numeric := (input ->> 'goal')::numeric;
begin
  if exists (select from public.challenges c where c.id = create_challenge.id and c.created_by = me) then return id; end if;
  if app.role_in(community) is distinct from 'founder' then perform app.fail('not_allowed'); end if;
  if (input ->> 'startsAt')::timestamptz not between now() - interval '100 days' and now() + interval '1 year' then
    perform app.fail('invalid');
  end if;
  perform app.hit('challenge', 5, '1 day');
  insert into public.challenges (id, community_id, created_by, title, description, sport, unit, goal,
    community_goal, starts_at, ends_at)
  select create_challenge.id, community, me, trim(input ->> 'title'), coalesce(trim(input ->> 'description'), ''),
    (input ->> 'sport')::public.sport_id, (input ->> 'unit')::public.challenge_unit, goal,
    goal * greatest(c.member_count, 1), (input ->> 'startsAt')::timestamptz, (input ->> 'endsAt')::timestamptz
  from public.communities c where c.id = community;
  insert into public.challenge_participants (challenge_id, user_id) values (id, me);
  return id;
end 
$$;

/* ---------- Names that pass for the team ---------- */

-- Letters of ornament ("𝐙𝐄𝐋𝐋𝐀", "Ⓩⓔⓛⓛⓐ") are read as the letters they show. The alphabets below are not used in names
-- in Brazil, and have letters equal to ours: Cherokee, Lisu, Coptic, Canadian, phonetic, ancient ones, and letters in boxes.
create or replace function app.is_clear_name(name text) returns boolean
language sql IMMUTABLE PARALLEL SAFE set search_path = '' as $$
  select name !~ '[\u0001-\u001F\u007F-\u009F\u00AD\u034F\u061C\u115F\u1160\u180E\u200B\u200C\u200E\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF\uFFA0]'
    and not (name ~* '[a-z]' and name ~ '[\u0370-\u052F]')
    and normalize(name, nfkc) !~ '[\u0250-\u0258\u025A-\u02AF\u13A0-\u167F\u1D00-\u1DBF\u2C80-\u2CFF\uA4D0-\uA4FF\uAB30-\uABBF\U00010280-\U0001044F\U0001F150-\U0001F189]';
$$;

create or replace function app.is_team_name(name text, is_person boolean) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  with read as (select translate(app.plain(normalize(name, nfkc)), '|ǀ∣', 'lll') as words)
  select words ~ '\mzella\M'
    or is_person and translate(words, '013457', 'oieast') ~ '\m(admin|administrador|administradora|administracao|moderador|moderadora|moderacao|supp?orte?|staff|(equipe|conta) (oficial|verificada))\M'
    or regexp_replace(words, '[^a-z0-9]', '', 'g') ~ '^(equipe|time|app|suporte|oficial)?[z2][e3]([l1]{2,}|ii)[a4](app|oficial|suporte|sports|pro)?$' and words ~ '[a-z]'
  from read;
$$;

-- A title, a link, a rule or a place that was reported did not reach the team: only the text did.
create function app.words_of(list jsonb) returns text language sql immutable set search_path = '' as $$
  select string_agg(word, ' · ') from jsonb_array_elements_text(case when jsonb_typeof(list) = 'array' then list else '[]' end) word;
$$;
revoke execute on function app.words_of(jsonb) from public, anon, authenticated;
create or replace function rpc.moderation_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_staff();
  return (
    with waiting as (
      select r.target, r.target_id, (array_agg(r.subject_id))[1] as subject_id, count(*)::int as total,
        min(r.created_at) as since, array_agg(distinct r.reason::text) as reasons,
        coalesce(array_agg(r.details) filter (where r.details is not null), '{}') as details,
        (array_agg(r.snapshot order by r.created_at desc))[1] as snapshot,
        bool_or(r.reason in ('minor_safety', 'self_harm', 'violence')) as urgent
      from public.reports r where r.state = 'open' group by r.target, r.target_id
      order by urgent desc, total desc, since limit 100
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'target', w.target, 'id', w.target_id, 'total', w.total, 'since', w.since, 'reasons', w.reasons,
      'details', w.details, 'urgent', w.urgent, 'state', app.state_of(w.target, w.target_id),
      'text', left(concat_ws(' · ', nullif(w.snapshot ->> 'text', ''), nullif(w.snapshot ->> 'body', ''),
        w.snapshot ->> 'name', w.snapshot ->> 'title', w.snapshot ->> 'headline', w.snapshot ->> 'description', w.snapshot ->> 'bio',
        w.snapshot ->> 'venue', w.snapshot ->> 'neighborhood', w.snapshot ->> 'distance', app.words_of(w.snapshot -> 'links'), app.words_of(w.snapshot -> 'pinned'),
        app.words_of(w.snapshot -> 'rules'), app.words_of(w.snapshot -> 'kit')), 2000),
      'images', coalesce(case when jsonb_typeof(w.snapshot -> 'images') = 'array' then w.snapshot -> 'images' end,
        case when w.snapshot ->> 'photo' is not null then jsonb_build_array(w.snapshot -> 'photo') end, '[]'),
      'subject', case when p.id is not null then jsonb_build_object('id', p.id, 'name', p.name, 'status', p.status,
        'decisions', (select count(*) from public.moderation_actions a where a.subject_id = p.id
          and a.action in ('remove', 'warn', 'suspend') and a.appeal_accepted is not true)) end)
      order by w.urgent desc, w.total desc, w.since), '[]')
    from waiting w left join public.profiles p on p.id = w.subject_id
  );
end 
$$;

/* ---------- Copying everybody ---------- */

-- Opening profiles had a limit, but these lists gave the same people without one. Far above what a person does.
alter function rpc.suggestions(public.city_id, public.sport_id, public.level, text, int) set schema app;
revoke execute on function app.suggestions(public.city_id, public.sport_id, public.level, text, int) from public, anon, authenticated;
create function rpc.suggestions(in_city public.city_id default null, with_sport public.sport_id default null,
  at_level public.level default null, after text default null, max_rows int default 30) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  -- Not `require_me`: who is still in the onboarding meets people too.
  perform app.scope();
  -- The first page is asked again at each like and each message; the next ones are only of who goes on looking.
  perform app.hit('suggestions', 600, interval '1 hour');
  if after is not null then perform app.hit('suggestions_more', 60, interval '1 hour'); end if;
  return app.suggestions(in_city, with_sport, at_level, after, least(max_rows, 30));
end $$;

alter function rpc.activities(uuid, timestamptz, int) set schema app;
revoke execute on function app.activities(uuid, timestamptz, int) from public, anon, authenticated;
create function rpc.activities(person uuid default null, since timestamptz default null, max_rows int default 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if person is distinct from auth.uid() and person is not null then
    perform app.scope();
    perform app.hit('person_lists', 900, interval '1 hour');
  end if;
  return app.activities(person, since, max_rows);
end $$;

alter function rpc.posts_by(uuid, uuid, boolean) set schema app;
revoke execute on function app.posts_by(uuid, uuid, boolean) from public, anon, authenticated;
create function rpc.posts_by(person uuid default null, community uuid default null, saved boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if community is not null or (person is distinct from auth.uid() and person is not null) then
    perform app.scope();
    perform app.hit('person_lists', 900, interval '1 hour');
  end if;
  return app.posts_by(person, community, saved);
end $$;

alter function rpc.community_people(uuid, text) set schema app;
alter function rpc.event_people(uuid) set schema app;
revoke execute on function app.community_people(uuid, text), app.event_people(uuid) from public, anon, authenticated;
create function rpc.community_people(community uuid, wanted text default 'active') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform app.scope();
  perform app.hit('group_people', 900, interval '1 hour');
  return app.community_people(community, wanted);
end $$;
create function rpc.event_people(event uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform app.scope();
  perform app.hit('group_people', 900, interval '1 hour');
  return app.event_people(event);
end $$;

-- A photo is opened by its address. Listing gave the folders, and each folder is a person. The app never lists.
create policy "zella: nobody lists" on storage.objects as restrictive for select to authenticated
using (coalesce(storage.operation(), '') not like '%list%');

/* ---------- Left by the panel ---------- */

-- Made by Supabase with the project, to turn RLS on in new tables. Nobody has to call it.
do $$ begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end $$;

select app.expose();
