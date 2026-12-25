/* What the review of phase 6 found. */

/* ---------- The evidence ---------- */

-- The photos of a workout live in the workout, not in the post.
alter function app.snapshot(public.report_target, uuid) rename to snapshot_of;
create function app.snapshot(target public.report_target, item uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select app.snapshot_of(target, item) || coalesce((
    select jsonb_build_object('images', to_jsonb(a.photos || p.images),
      'text', concat_ws(' · ', nullif(p.text, ''), a.title, a.description))
    from public.posts p join public.activities a on a.id = p.activity_id
    where target = 'post' and p.id = item), '{}');
$$;
update public.reports r set snapshot = app.snapshot(r.target, r.target_id)
where r.state = 'open' and r.target = 'post' and app.snapshot(r.target, r.target_id) is not null;

-- A reported photo stays while the report is open, and while its decision may be answered.
create function app.is_evidence(owner text, ref text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select from public.reports r
    where r.subject_id::text = owner and (r.state = 'open' or r.resolved_at > now() - interval '30 days')
      and (r.snapshot -> 'images' ? ref or r.snapshot ->> 'photo' = ref));
$$;
alter function app.orphan_files(int) rename to orphan_files_before_reports;
create function app.orphan_files(max_rows int default 500) returns table (bucket text, path text)
language sql stable security definer set search_path = '' as $$
  -- The kept ones must not fill the page and hide the others.
  select o.bucket, o.path
  from app.orphan_files_before_reports(max_rows + (select 2 * count(*)::int * 10 from public.reports
    where state = 'open' or resolved_at > now() - interval '30 days')) o
  where not app.is_evidence(split_part(o.path, '/', 1),
    'storage:' || o.bucket || '/' || regexp_replace(o.path, '-s\.jpg$', '.jpg'))
  limit max_rows;
$$;
revoke execute on function app.orphan_files(int), app.orphan_files_before_reports(int) from public, anon, authenticated;
grant execute on function app.orphan_files(int) to service_role;

-- What was reported is kept for 180 days after the decision, and then only the decision stays.
create function app.forget_reports() returns void
language sql security definer set search_path = '' as $$
  update public.reports set snapshot = null, details = null
  where state <> 'open' and resolved_at < now() - interval '180 days' and (snapshot is not null or details is not null);
$$;
select cron.schedule('forget-reports', '50 4 * * *', 'select app.forget_reports()');

/* ---------- The team ---------- */

-- Two decisions of the same moment still have an order.
alter table public.moderation_actions alter column created_at set default clock_timestamp();

create or replace function app.is_staff() returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  -- The second factor is part of the rule, not only of the screen.
  select exists (select from app.staff s join public.profiles p on p.id = s.user_id
      where s.user_id = auth.uid() and p.status = 'active')
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- How long somebody is out: the longest of the suspensions that still hold. Null: they are not.
create function app.suspended_for(person uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select max(coalesce(a.until, 'infinity')) from public.moderation_actions a
  where a.subject_id = person and a.action = 'suspend' and a.appeal_accepted is not true
    and coalesce(a.until, 'infinity') > now()
    and not exists (select from public.moderation_actions o where o.subject_id = person
      and o.action = 'reinstate' and o.created_at > a.created_at);
$$;
create function app.apply_suspension(person uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare until timestamptz := app.suspended_for(person);
begin
  update public.profiles set status = case when until is null then 'active' else 'suspended' end::public.account_status,
    suspended_until = nullif(until, 'infinity')
  where id = person and status in ('active', 'suspended');
end $$;
-- Whatever wrote the decision, the state of the account follows all of them.
create function app.follow_decision() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.subject_id is not null and new.action in ('suspend', 'reinstate') then
    perform app.apply_suspension(new.subject_id);
  end if;
  return null;
end $$;
create trigger follow_decision after insert or update of appeal_accepted on public.moderation_actions
  for each row execute function app.follow_decision();

alter function rpc.answer_appeal(uuid, boolean, text) set schema app;
alter function app.answer_appeal(uuid, boolean, text) rename to close_appeal;
create function rpc.answer_appeal(decision uuid, accept boolean, answer text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_staff(); subject uuid;
begin
  select subject_id into subject from public.moderation_actions where id = decision;
  -- About somebody of the team, only an admin decides.
  if exists (select from app.staff where user_id = subject)
    and not exists (select from app.staff where user_id = me and role = 'admin')
  then perform app.fail('not_allowed'); end if;
  perform app.close_appeal(decision, accept, answer);
  perform app.apply_suspension(subject);
end $$;

/* ---------- Warnings, health and failures ---------- */

create or replace function app.warn_team() returns void
language plpgsql security definer set search_path = '' as $$
declare many int; today text := app.local_day(now())::text;
begin
  select count(*) into many from public.reports where state = 'open' and created_at < now() - interval '12 hours';
  if many > 0 then
    perform app.notify(s.user_id, 'moderation', null, 'queue:' || today,
      many || case when many = 1 then ' denúncia espera' else ' denúncias esperam' end || ' uma decisão', null, '/admin')
    from app.staff s where not exists (select from public.notifications n
      where n.user_id = s.user_id and n.group_key = 'queue:' || today);
  end if;
  select coalesce(sum(total), 0) into many from app.client_errors where day = app.local_day(now());
  if many >= 50 then
    perform app.notify(s.user_id, 'moderation', null, 'errors:' || today,
      'O app falhou ' || many || ' vezes hoje. Veja em Moderação', null, '/admin')
    from app.staff s where s.role = 'admin' and not exists (select from public.notifications n
      where n.user_id = s.user_id and n.group_key = 'errors:' || today);
  end if;
  delete from app.client_errors where day < app.local_day(now()) - 30;
  -- The history of the jobs grows for ever.
  delete from cron.job_run_details where end_time < now() - interval '14 days';
end $$;

-- "ready" is what a deploy needs. The other two are for people: they do not stop a repair.
create or replace function app.health() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'database', true,
    -- The hourly job. Until it runs for the first time, there is nothing to judge.
    'jobs', coalesce((select max(d.end_time) filter (where d.status = 'succeeded') > now() - interval '3 hours'
      from cron.job_run_details d join cron.job j on j.jobid = d.jobid where j.jobname = 'clean-up'),
      not exists (select from cron.job_run_details d join cron.job j on j.jobid = d.jobid where j.jobname = 'clean-up')),
    'files', exists (select from storage.buckets where id = 'posts'),
    'functions', exists (select from app.settings where key = 'functions_url'),
    'errors', (select coalesce(sum(total), 0) from app.client_errors where day = app.local_day(now())) < 200,
    'waiting', not exists (select from public.reports where state = 'open' and created_at < now() - interval '24 hours'));
$$;

-- Only the kind of error, the place in the code and the name of the screen fit here: no free text.
create or replace function rpc.report_error(build text, platform text, screen text, message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if report_error.message !~ '^[A-Za-z]{1,40}( [a-z_]{1,30}| [0-9]{1,7}:[0-9]{1,7})?$'
    or report_error.screen !~ '^/([a-z-]+|\[[a-z]+\]|/){0,12}$' or report_error.build !~ '^[a-z0-9]{1,20}$'
  then perform app.fail('invalid'); end if;
  perform app.hit('error', 20, '1 hour');
  insert into app.client_errors as e (build, platform, screen, message)
  values (report_error.build, report_error.platform, left(report_error.screen, 60), report_error.message)
  on conflict on constraint client_errors_pkey do update set total = e.total + 1, last_at = now();
end $$;
delete from app.client_errors;

/* ---------- Health ---------- */

-- The heart is only of the person, also inside a workout that others see.
create or replace function app.activity_json(a public.activities) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_strip_nulls(jsonb_build_object('id', a.id, 'userId', a.user_id, 'sport', a.sport,
    'title', a.title, 'description', a.description, 'startedAt', app.iso(a.started_at),
    'durationSec', a.duration_sec, 'distanceKm', a.distance_km, 'elevationM', a.elevation_m, 'sets', a.sets,
    'volumeKg', a.volume_kg, 'matches', a.matches, 'stations', a.stations,
    'neighborhood', a.neighborhood, 'recordLabel', a.record_label, 'photos', a.photos,
    'source', a.source, 'visibility', a.visibility)
    || case when a.user_id = auth.uid()
      then jsonb_build_object('avgHr', a.avg_hr, 'maxHr', a.max_hr, 'calories', a.calories) else '{}' end);
$$;

revoke execute on all functions in schema app from anon;
revoke execute on function app.snapshot(public.report_target, uuid), app.snapshot_of(public.report_target, uuid),
  app.is_evidence(text, text), app.forget_reports(), app.suspended_for(uuid), app.apply_suspension(uuid),
  app.follow_decision(), app.close_appeal(uuid, boolean, text) from public, anon, authenticated;
select app.expose();
