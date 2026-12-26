/*
 * What the watches tell. Two ways in: the phone reads its own store (Apple Health, Health Connect) and
 * sends the days, or the server asks the maker (Whoop, Oura) with a key the person gave.
 * Each source keeps its own days. Nothing here is a diagnosis, and nothing is made up: what the watch
 * did not measure stays empty.
 */

alter table public.consents drop constraint consents_kind_check;
alter table public.consents add constraint consents_kind_check check (kind in ('terms', 'privacy', 'health', 'devices'));

alter table health.device_connections
  add column next_sync_at timestamptz not null default now(),
  add column claimed_until timestamptz,
  -- The maker no longer accepts the key: the person has to connect again.
  add column is_broken boolean not null default false,
  -- Each failure waits longer than the one before, so that the others are not held back.
  add column failures int not null default 0;
create index on health.device_connections (next_sync_at) where not is_broken;

-- A connection that began and did not come back yet. Only the hash of the secret is kept.
create table health.device_links (
  state bytea primary key,
  user_id uuid not null references public.profiles on delete cascade,
  device public.device_id not null,
  back text not null,
  version text not null,
  expires_at timestamptz not null default now() + interval '15 minutes'
);
create index on health.device_links (user_id);
-- Keys to give back to the maker, also when the account is gone. They say nothing about whose they were.
create table health.revocations (
  id bigint generated always as identity primary key,
  device public.device_id not null,
  access_token bytea not null,
  refresh_token bytea,
  tries int not null default 0,
  try_at timestamptz not null default now()
);
alter table health.device_links enable row level security;
alter table health.revocations enable row level security;
grant all on health.device_links, health.revocations to service_role;

create function app.queue_revocation() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into health.revocations (device, access_token, refresh_token) values (old.device, old.access_token, old.refresh_token);
  perform app.call_function('wearables');
  return old;
end $$;
create trigger queue_revocation after delete on health.device_tokens for each row execute function app.queue_revocation();

/* ---------- Recovery ---------- */

/* An estimate of ZELLA for who has a watch without a recovery score: how the variability and the resting
   heart rate of the night compare with the usual of the same person, on the same device. Whoop and Oura
   send their own score, and it is never replaced. With fewer than 7 nights there is no usual, so no number.
   A night like the others gives 75; one standard deviation is worth 20 points. */
create function app.estimate_recovery(person uuid, from_source public.device_id, since date) returns void
language sql security definer set search_path = '' as $$
  update health.health_days h set recovery = x.value, is_estimated = x.value is not null
  from (
    select d.day, (select case when count(z) > 0 then round(least(98, greatest(5, 75 + 20 * avg(z))))::int end from unnest(array[
        case when u.hrv_nights >= 7 then (ln(d.hrv) - u.hrv) / greatest(u.hrv_spread, 0.08) end,
        case when u.rest_nights >= 7 then (u.rest - d.resting_hr) / greatest(u.rest_spread, 2) end]) z) as value
    from health.health_days d cross join lateral (
      select count(b.hrv) as hrv_nights, avg(ln(b.hrv)) as hrv, coalesce(stddev_samp(ln(b.hrv)), 0) as hrv_spread,
        count(b.resting_hr) as rest_nights, avg(b.resting_hr) as rest, coalesce(stddev_samp(b.resting_hr), 0) as rest_spread
      from health.health_days b where b.user_id = person and b.source = from_source
        and b.day >= d.day - 30 and b.day < d.day) u
    where d.user_id = person and d.source = from_source and d.day >= since and (d.recovery is null or d.is_estimated)
  ) x
  where h.user_id = person and h.source = from_source and h.day = x.day;
$$;

/* ---------- Writing ---------- */

-- Takes the days as they are on the watch now: from `since` on, what is no longer there goes away.
create function app.save_health(person uuid, from_source public.device_id, since date, days jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Disconnecting waits for this to end, or this finds nothing connected: no day is left behind.
  perform app.lock_person(person);
  if since is null or jsonb_typeof(days) is distinct from 'array' or jsonb_array_length(days) > 400
    or exists (select from jsonb_array_elements(days) d where (d ->> 'day')::date is null
      or (d ->> 'day')::date not between greatest(since, current_date - 400) and current_date + 1)
  then perform app.fail('invalid'); end if;
  if not exists (select from health.device_connections c where c.user_id = person and c.device = from_source) then
    perform app.fail('not_allowed');
  end if;
  delete from health.health_days h where h.user_id = person and h.source = from_source and h.day >= since;
  insert into health.health_days (user_id, day, source, recovery, sleep_hours, sleep_quality, hrv, resting_hr, strain)
  select person, (d ->> 'day')::date, from_source, (d ->> 'recovery')::numeric::int, (d ->> 'sleepHours')::numeric,
    (d ->> 'sleepQuality')::numeric::int, (d ->> 'hrv')::numeric::int, (d ->> 'restingHr')::numeric::int, (d ->> 'strain')::numeric
  from jsonb_array_elements(days) d;
  perform app.estimate_recovery(person, from_source, since);
  update health.device_connections c set last_sync_at = now(), claimed_until = null, failures = 0, next_sync_at = now() + interval '2 hours'
  where c.user_id = person and c.device = from_source;
exception when check_violation or unique_violation or invalid_text_representation or numeric_value_out_of_range
  or datetime_field_overflow or invalid_datetime_format or not_null_violation then perform app.fail('invalid');
end $$;

create function app.allow_devices(person uuid, version text) returns void
language sql security definer set search_path = '' as $$
  insert into public.consents (user_id, kind, version)
  select person, 'devices', left(version, 20) where not app.has_consent(person, 'devices');
$$;

-- The store of the phone. Saying yes here is what allows the reading.
create function rpc.connect_health(device public.device_id, version text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if device not in ('apple_health', 'health_connect') then perform app.fail('not_allowed'); end if;
  perform app.lock_person(me);
  perform app.allow_devices(me, version);
  insert into health.device_connections (user_id, device) values (me, connect_health.device) on conflict do nothing;
end $$;
create function rpc.save_health(device public.device_id, since date, days jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if device not in ('apple_health', 'health_connect') or not app.has_consent(me, 'devices') then perform app.fail('not_allowed'); end if;
  if jsonb_typeof(days) is distinct from 'array' then perform app.fail('invalid'); end if;
  perform app.hit('health', 120, interval '1 hour');
  perform app.lock_person(me);
  -- The phone has no score to send. One that says it does is not to be believed.
  perform app.save_health(me, device, since, (select coalesce(jsonb_agg(d - 'recovery' - 'strain'), '[]') from jsonb_array_elements(days) d));
end $$;
-- What came from it goes with it, and the last one takes the consent along.
create function rpc.disconnect_health(device public.device_id) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null then perform app.fail('signed_out'); end if;
  perform app.lock_person(me);
  delete from health.health_days h where h.user_id = me and h.source = disconnect_health.device;
  delete from health.device_connections c where c.user_id = me and c.device = disconnect_health.device;
  if not exists (select from health.device_connections c where c.user_id = me) then
    update public.consents c set revoked_at = now() where c.user_id = me and c.kind = 'devices' and c.revoked_at is null;
  end if;
end $$;

-- Taking back the yes of the watches erases what they told. The one of the coach takes this one along.
create or replace function rpc.set_consent(kind text, version text, granted boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  perform app.lock_person(auth.uid());
  update public.consents c set revoked_at = now() where c.user_id = auth.uid() and c.revoked_at is null
    and (c.kind = set_consent.kind or (not granted and set_consent.kind = 'health' and c.kind = 'devices'));
  if granted then
    insert into public.consents (user_id, kind, version) values (auth.uid(), kind, left(version, 20));
  elsif kind in ('health', 'devices') then
    delete from health.health_days where user_id = auth.uid();
    delete from health.device_connections where user_id = auth.uid();
    if kind = 'health' then delete from public.coach_messages where user_id = auth.uid(); end if;
  end if;
end $$;

/* ---------- Reading ---------- */

create function rpc.my_devices() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.device, 'lastSync', app.iso(c.last_sync_at), 'isBroken', c.is_broken)), '[]')
  from health.device_connections c where c.user_id = auth.uid();
$$;
/* One day, one number, whatever the watches: the devices that are worn all night come first. Variability
   is measured in two ways that do not compare (Apple uses another one), so it all comes from one source. */
create function rpc.health_history(days int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with mine as (
    select h.*, array_position(array['whoop', 'oura', 'garmin', 'apple_health', 'health_connect']::public.device_id[], h.source) as place
    from health.health_days h
    where h.user_id = auth.uid() and h.day > app.local_day(now()) - least(greatest(days, 1), 400)
      and h.day <= app.local_day(now())
  ), of_hrv as (select min(place) as place from mine where hrv is not null),
  merged as (
    select m.day,
      (array_agg(m.recovery order by m.is_estimated, m.place) filter (where m.recovery is not null))[1] as recovery,
      (array_agg(m.is_estimated order by m.is_estimated, m.place) filter (where m.recovery is not null))[1] as is_estimated,
      (array_agg(m.sleep_hours order by m.place) filter (where m.sleep_hours is not null))[1] as sleep_hours,
      (array_agg(m.sleep_quality order by m.place) filter (where m.sleep_quality is not null))[1] as sleep_quality,
      max(m.hrv) filter (where m.place = (select o.place from of_hrv o)) as hrv,
      (array_agg(m.resting_hr order by m.place) filter (where m.resting_hr is not null))[1] as resting_hr,
      (array_agg(m.strain order by m.place) filter (where m.strain is not null))[1] as strain
    from mine m group by m.day
  )
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('day', day, 'recovery', recovery, 'isEstimated', is_estimated,
    'sleepHours', sleep_hours, 'sleepQuality', sleep_quality, 'hrv', hrv, 'restingHr', resting_hr, 'strain', strain)) order by day), '[]')
  from merged;
$$;

/* ---------- Whoop and Oura: only the server ---------- */

-- The same limit, for when the server acts for the person.
create function app.hit_for(person uuid, what text, max_hits int, every interval) returns void
language plpgsql security definer set search_path = '' as $$
declare total int;
begin
  insert into public.rate_limits as r (user_id, action, window_start) values (person, what, date_bin(every, now(), 'epoch'))
  on conflict (user_id, action, window_start) do update set hits = r.hits + 1 returning hits into total;
  if total > max_hits then perform app.fail('rate_limited'); end if;
end $$;
create or replace function app.hit(what text, max_hits int, every interval) returns void
language sql security definer set search_path = '' as $$ select app.hit_for(auth.uid(), what, max_hits, every); $$;

create function app.health_link(person uuid, what public.device_id, state text, back text, version text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.hit_for(person, 'health_link', 20, interval '1 hour');
  delete from health.device_links l where l.expires_at < now() or (l.user_id = person and l.device = what);
  insert into health.device_links (state, user_id, device, back, version)
  values (sha256(convert_to(state, 'UTF8')), person, what, back, left(version, 20));
end $$;
-- Works once, and only for who began it: a link sent to someone else gives nothing.
create function app.health_link_take(person uuid, state text) returns jsonb
language sql security definer set search_path = '' as $$
  delete from health.device_links l where l.state = sha256(convert_to(health_link_take.state, 'UTF8')) and l.user_id = person and l.expires_at > now()
  returning jsonb_build_object('device', l.device, 'back', l.back, 'version', l.version);
$$;
create function app.health_link_back(state text) returns text
language sql stable security definer set search_path = '' as $$
  select l.back from health.device_links l where l.state = sha256(convert_to(health_link_back.state, 'UTF8')) and l.expires_at > now();
$$;
create function app.health_keep(person uuid, what public.device_id, access_ text, refresh_ text, expires timestamptz, version text, claim timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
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
    insert into health.revocations (device, access_token, refresh_token) values (what, decode(access_, 'base64'), decode(refresh_, 'base64'));
    return;
  end if;
  insert into health.device_tokens as t (user_id, device, access_token, refresh_token, expires_at)
  values (person, what, decode(access_, 'base64'), decode(refresh_, 'base64'), expires)
  on conflict on constraint device_tokens_pkey do update set access_token = excluded.access_token,
    refresh_token = coalesce(excluded.refresh_token, t.refresh_token), expires_at = excluded.expires_at;
end $$;
-- One at a time, for five minutes: longer than a run can last. The keys of the refresh work once, so two
-- runs never take the same connection, and what an old run brings back without its `claim` counts for nothing.
create function app.health_claim(only_for uuid, only_device public.device_id) returns jsonb
language sql security definer set search_path = '' as $$
  with due as (
    select c.user_id, c.device from health.device_connections c
    where case when only_for is null then not c.is_broken and c.next_sync_at <= now()
        and (c.claimed_until is null or c.claimed_until < now())
      else c.user_id = only_for and c.device = only_device end
      and exists (select from health.device_tokens t where t.user_id = c.user_id and t.device = c.device)
    order by c.next_sync_at limit 1 for update skip locked
  ), taken as (
    update health.device_connections c set claimed_until = clock_timestamp() + interval '5 minutes', failures = c.failures + 1,
      next_sync_at = now() + interval '10 minutes' * 2 ^ least(c.failures, 6)
    from due where c.user_id = due.user_id and c.device = due.device returning c.user_id, c.device, c.last_sync_at, c.claimed_until
  )
  select coalesce(jsonb_agg(jsonb_build_object('person', k.user_id, 'device', k.device, 'lastSync', k.last_sync_at, 'claim', k.claimed_until,
    'access', encode(t.access_token, 'base64'), 'refresh', encode(t.refresh_token, 'base64'), 'expires', t.expires_at)), '[]')
  from taken k join health.device_tokens t on t.user_id = k.user_id and t.device = k.device;
$$;
create function app.health_broken(person uuid, what public.device_id, claim timestamptz) returns void
language sql security definer set search_path = '' as $$
  update health.device_connections c set is_broken = true, claimed_until = null
  where c.user_id = person and c.device = what and c.claimed_until = claim;
$$;
create function app.health_arrived(person uuid, what public.device_id, claim timestamptz, since date, days jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.lock_person(person);
  if exists (select from health.device_connections c where c.user_id = person and c.device = what and c.claimed_until = claim) then
    perform app.save_health(person, what, since, days);
  end if;
end $$;
-- With nothing to tell, the next ones. With something, only takes note of it.
create function app.health_revocations(done bigint[], again bigint[]) returns jsonb
language sql security definer set search_path = '' as $$
  -- After three tries the key is let go: by then it has expired, or the maker is gone.
  delete from health.revocations r where r.id = any (done) or (r.id = any (again) and r.tries >= 3);
  with due as (select r.id from health.revocations r where r.try_at <= now() and cardinality(done) + cardinality(again) = 0 order by r.id limit 20 for update skip locked),
  taken as (update health.revocations r set tries = r.tries + 1, try_at = now() + interval '6 hours' from due where r.id = due.id returning r.*)
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'device', device, 'access', encode(access_token, 'base64'),
    'refresh', encode(refresh_token, 'base64'))), '[]') from taken;
$$;

create function public.health_link(person uuid, what public.device_id, state text, back text, version text) returns void
language sql security invoker set search_path = '' as $$ select app.health_link(person, what, state, back, version); $$;
create function public.health_link_take(person uuid, state text) returns jsonb
language sql security invoker set search_path = '' as $$ select app.health_link_take(person, state); $$;
create function public.health_link_back(state text) returns text
language sql stable security invoker set search_path = '' as $$ select app.health_link_back(state); $$;
create function public.health_keep(person uuid, what public.device_id, access_ text, refresh_ text, expires timestamptz, version text, claim timestamptz default null) returns void
language sql security invoker set search_path = '' as $$ select app.health_keep(person, what, access_, refresh_, expires, version, claim); $$;
create function public.health_claim(only_for uuid default null, only_device public.device_id default null) returns jsonb
language sql security invoker set search_path = '' as $$ select app.health_claim(only_for, only_device); $$;
create function public.health_arrived(person uuid, what public.device_id, claim timestamptz, since date, days jsonb) returns void
language sql security invoker set search_path = '' as $$ select app.health_arrived(person, what, claim, since, days); $$;
create function public.health_broken(person uuid, what public.device_id, claim timestamptz) returns void
language sql security invoker set search_path = '' as $$ select app.health_broken(person, what, claim); $$;
create function public.health_revocations(done bigint[] default '{}', again bigint[] default '{}') returns jsonb
language sql security invoker set search_path = '' as $$ select app.health_revocations(done, again); $$;

select cron.schedule('wearables', '*/5 * * * *', $$select app.call_function('wearables')
  where exists (select from health.device_connections c join health.device_tokens t using (user_id, device) where not c.is_broken and c.next_sync_at <= now())
    or exists (select from health.revocations where try_at <= now())$$);

revoke execute on all functions in schema app from anon;
do $$ declare f regprocedure; begin
  for f in select p.oid from pg_catalog.pg_proc p where p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
    and p.proname in ('queue_revocation', 'estimate_recovery', 'allow_devices', 'hit_for', 'health_link', 'health_link_take', 'health_link_back',
      'health_keep', 'health_claim', 'health_arrived', 'health_broken', 'health_revocations')
    or p.oid = 'app.save_health(uuid, public.device_id, date, jsonb)'::regprocedure
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
select app.expose();
