/* Knowing that something broke, without knowing whose it was. */

-- What failed in the app: the kind of error, the screen and the version. Never who, nor what was
-- written: names, ids, numbers and addresses are cut before it gets here, and again here.
create table app.client_errors (
  day date not null default app.local_day(now()),
  build text not null check (length(build) <= 20),
  platform text not null check (platform in ('web', 'ios', 'android')),
  screen text not null check (length(screen) <= 60),
  message text not null check (length(message) <= 200),
  total int not null default 1,
  last_at timestamptz not null default now(),
  primary key (day, build, platform, screen, message)
);
alter table app.client_errors enable row level security;
revoke all on app.client_errors from public, anon, authenticated;

create function rpc.report_error(build text, platform text, screen text, message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  perform app.hit('error', 20, '1 hour');
  insert into app.client_errors as e (build, platform, screen, message)
  values (left(report_error.build, 20), report_error.platform,
    left(regexp_replace(report_error.screen, '[0-9a-f-]{16,}|[0-9]+', '#', 'g'), 60),
    left(regexp_replace(regexp_replace(report_error.message, '\S+@\S+|https?://\S+|"[^"]*"|''[^'']*''', '*', 'g'),
      '[0-9a-f-]{16,}|[0-9]+', '#', 'g'), 200))
  on conflict on constraint client_errors_pkey do update set total = e.total + 1, last_at = now();
end $$;

-- For the team, in the panel.
create function rpc.app_errors() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_staff();
  return (select coalesce(jsonb_agg(x.line), '[]') from (
    select jsonb_build_object('id', concat_ws('|', day, build, platform, screen, message), 'build', build, 'platform', platform,
      'screen', screen, 'message', message, 'total', total, 'lastAt', last_at) as line
    from app.client_errors where day >= app.local_day(now()) - 7 order by total desc, last_at desc limit 50) x);
end $$;

-- Whether the parts that nobody looks at are working. Only for the health page of the server.
create function app.health() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'database', true,
    -- The hourly job. A new project has 3 hours to run its first one.
    'jobs', coalesce((select max(d.end_time) > now() - interval '3 hours' from cron.job_run_details d
      join cron.job j on j.jobid = d.jobid where j.jobname = 'clean-up' and d.status = 'succeeded'),
      (select max(d.start_time) is null from cron.job_run_details d)),
    'files', exists (select from storage.buckets where id = 'posts'),
    'functions', exists (select from app.settings where key = 'functions_url'),
    'errors', (select coalesce(sum(total), 0) from app.client_errors where day = app.local_day(now())) < 200,
    'waiting', (select count(*) from public.reports where state = 'open' and created_at < now() - interval '24 hours') = 0);
$$;
create function public.health() returns jsonb
language sql stable security invoker set search_path = '' as $$ select app.health(); $$;
revoke execute on function public.health(), app.health() from public, anon, authenticated;
grant execute on function public.health(), app.health() to service_role;

-- The team hears once a day about what is urgent, in the app.
create function app.warn_team() returns void
language plpgsql security definer set search_path = '' as $$
declare person uuid; many int;
begin
  select count(*) into many from public.reports where state = 'open' and created_at < now() - interval '12 hours';
  if many > 0 then
    for person in select user_id from app.staff loop
      perform app.notify(person, 'moderation', null, 'queue:' || app.local_day(now()),
        many || case when many = 1 then ' denúncia espera' else ' denúncias esperam' end || ' uma decisão', null, '/admin');
    end loop;
  end if;
  select coalesce(sum(total), 0) into many from app.client_errors where day = app.local_day(now());
  if many >= 50 then
    for person in select user_id from app.staff where role = 'admin' loop
      perform app.notify(person, 'moderation', null, 'errors:' || app.local_day(now()),
        'O app falhou ' || many || ' vezes hoje. Veja em Moderação', null, '/admin');
    end loop;
  end if;
  delete from app.client_errors where day < app.local_day(now()) - 30;
  -- The history of the jobs grows for ever.
  delete from cron.job_run_details where end_time < now() - interval '14 days';
end $$;
revoke execute on function app.warn_team() from public, anon, authenticated;
select cron.schedule('warn-team', '15 * * * *', 'select app.warn_team()');

revoke execute on all functions in schema app from anon;
select app.expose();
