-- Who entered, from where and when (Marco Civil, art. 15: six months), and what changed in the
-- safety of an account. Never a password, a key, a message or health.

create table app.access_log (
  id bigint generated always as identity primary key,
  -- Without a tie to the account: the law asks for it also after the account is gone.
  person uuid not null,
  what text not null check (what in ('entry', 'use', 'password', 'email', 'factor_on', 'factor_off', 'export', 'export_refused', 'deleted', 'staff_on', 'staff_off')),
  ip inet,
  at timestamptz not null default now()
);
alter table app.access_log enable row level security;
revoke all on app.access_log from public, anon, authenticated;
create index on app.access_log (person, at);
create index on app.access_log (what, at);

-- It writes down; it never stops anybody from entering.
create function app.log_access(person uuid, what text, ip inet default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.access_log (person, what, ip) values (log_access.person, log_access.what, log_access.ip);
exception when others then raise warning 'access_log: %', sqlstate;
end $$;
revoke execute on function app.log_access(uuid, text, inet) from public, anon, authenticated;

create function app.on_session() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform app.log_access(new.user_id, 'entry', new.ip);
  -- The key is renewed every hour: once a day, or when the address changes, is enough.
  elsif new.ip is distinct from old.ip or new.refreshed_at::date is distinct from coalesce(old.refreshed_at, old.created_at at time zone 'utc')::date then
    perform app.log_access(new.user_id, 'use', new.ip);
  end if;
  return null;
end $$;
create trigger log_session after insert or update of ip, refreshed_at on auth.sessions
  for each row execute function app.on_session();

create function app.on_account_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then perform app.log_access(old.id, 'deleted'); return null; end if;
  if new.encrypted_password is distinct from old.encrypted_password then perform app.log_access(new.id, 'password'); end if;
  if new.email is distinct from old.email then perform app.log_access(new.id, 'email'); end if;
  return null;
end $$;
create trigger log_account after update of encrypted_password, email or delete on auth.users
  for each row execute function app.on_account_change();

create function app.on_factor() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    if old.status = 'verified' then perform app.log_access(old.user_id, 'factor_off'); end if;
  elsif new.status = 'verified' and old.status is distinct from 'verified' then perform app.log_access(new.user_id, 'factor_on');
  end if;
  return null;
end $$;
create trigger log_factor after update of status or delete on auth.mfa_factors
  for each row execute function app.on_factor();

-- Somebody new in the team is told to who already runs it: it is how a break-in would settle.
create function app.on_staff() returns trigger
language plpgsql security definer set search_path = '' as $$
declare person uuid := coalesce(new.user_id, old.user_id);
begin
  perform app.log_access(person, case when tg_op = 'DELETE' then 'staff_off' else 'staff_on' end);
  insert into public.audit_log (action, target, target_id, details)
  values ('staff.' || case tg_op when 'DELETE' then 'off' else 'on' end, 'profile', person, jsonb_build_object('subject', person, 'role', case when tg_op <> 'DELETE' then new.role::text end));
  if tg_op <> 'DELETE' then
    perform app.notify(s.user_id, 'moderation', null, 'staff:' || person || ':' || new.role,
      'Alguém entrou na equipe ou mudou de cargo. Se não foi você, veja o manual de segurança', null, '/admin')
    from app.staff s where s.role = 'admin' and s.user_id <> person;
  end if;
  return null;
end $$;
create trigger log_staff after insert or update of role or delete on app.staff
  for each row execute function app.on_staff();

/* ---------- Warnings ---------- */

-- Much more than a normal day, in the last hour. Said once a day to each one who runs the team.
-- One summary of who may do what: the locks of each row, the tables, the functions and the check before each request.
create function app.safety_print() returns text
language sql stable security definer set search_path = '' as $$
  select md5(coalesce(string_agg(x.line, E'\n' order by x.line), '')) from (
    select concat_ws('|', p.schemaname, p.tablename, p.policyname, p.permissive, p.roles, p.cmd, p.qual, p.with_check) as line
      from pg_catalog.pg_policies p where p.schemaname in ('public', 'health', 'app', 'storage', 'realtime')
    union all select concat_ws('|', c.oid::regclass, c.relrowsecurity, (select string_agg(a::text, ',' order by a::text) from unnest(c.relacl) a))
      from pg_catalog.pg_class c where c.relkind in ('r', 'v', 'm', 'p')
        and c.relnamespace in ('public'::regnamespace, 'health'::regnamespace, 'app'::regnamespace)
    union all select concat_ws('|', f.oid::regprocedure, f.prosecdef, f.proconfig::text, md5(f.prosrc), (select string_agg(a::text, ',' order by a::text) from unnest(f.proacl) a))
      from pg_catalog.pg_proc f where f.pronamespace in ('public'::regnamespace, 'rpc'::regnamespace, 'app'::regnamespace)
    union all select concat_ws('|', r.setrole::regrole, (select string_agg(s, ',' order by s) from unnest(r.setconfig) s))
      from pg_catalog.pg_db_role_setting r where r.setrole <> 0) x;
$$;

create function app.warn_safety() returns void
language plpgsql security definer set search_path = '' as $$
declare today text := app.local_day(now())::text; sign record; now_ text := app.safety_print(); before text; spent bigint; cap bigint;
begin
  select value #>> '{}' into before from app.settings where key = 'safety_print';
  if before is distinct from now_ then
    insert into app.settings (key, value) values ('safety_print', to_jsonb(now_))
      on conflict (key) do update set value = excluded.value;
    -- The first time there is nothing to compare with.
    if before is not null then
      insert into public.audit_log (action, target) values ('safety.rules', 'database');
      perform app.notify(s.user_id, 'moderation', null, 'safety:rules:' || now_,
        'As regras de acesso do banco mudaram. Se ninguém publicou uma versão agora, veja o manual de segurança', null, '/admin')
      from app.staff s where s.role = 'admin';
    end if;
  end if;

  select coalesce(sum(u.micros), 0) into spent from app.coach_usage u where u.created_at >= date_trunc('month', now());
  cap := (app.setting('coach') ->> 'monthlyUsd')::numeric * 1000000;
  if spent >= cap * 0.8 and cap > 0 then
    perform app.notify(s.user_id, 'moderation', null, 'safety:coach:' || left(today, 7),
      'O Coach já gastou mais de 80% do limite do mês', null, '/admin')
    from app.staff s where s.role = 'admin' and not exists (select from public.notifications n
      where n.user_id = s.user_id and n.group_key = 'safety:coach:' || left(today, 7));
  end if;

  for sign in
    select w.what, count(l.id) as many, w.text from (values
      ('export', 20, 'Muita gente baixou os próprios dados na última hora'),
      ('export_refused', 20, 'Muitas senhas erradas ao baixar dados na última hora'),
      ('deleted', 20, 'Muitas contas foram apagadas na última hora'),
      ('password', 50, 'Muitas senhas foram trocadas na última hora'),
      ('factor_off', 10, 'Muita gente desligou a verificação em duas etapas na última hora')) w (what, at_least, text)
    join app.access_log l on l.what = w.what and l.at > now() - interval '1 hour'
    group by w.what, w.at_least, w.text having count(l.id) >= w.at_least
  loop
    perform app.notify(s.user_id, 'moderation', null, 'safety:' || sign.what || ':' || today,
      sign.text || ': ' || sign.many || '. Veja o manual de segurança', null, '/admin')
    from app.staff s where s.role = 'admin' and not exists (select from public.notifications n
      where n.user_id = s.user_id and n.group_key = 'safety:' || sign.what || ':' || today);
  end loop;
  -- Six months, as the law says, and not a day more.
  delete from app.access_log where at < now() - interval '6 months';
end $$;
revoke execute on function app.on_session(), app.on_account_change(), app.on_factor(), app.on_staff(), app.warn_safety(), app.safety_print() from public, anon, authenticated;
select cron.schedule('warn-safety', '25 * * * *', 'select app.warn_safety()');

/* ---------- The copy of my data ---------- */

create or replace function rpc.export_data(password text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  secret text;
begin
  if me is null then perform app.fail('signed_out'); end if;
  begin
    perform app.hit('guess', 5, interval '1 hour');
  exception when raise_exception then
    return jsonb_build_object('error', 'rate_limited');
  end;
  select nullif(u.encrypted_password, '') into secret from auth.users u where u.id = me;
  -- Without a password (Apple, Google), the entry itself has to be recent.
  if (secret is not null and extensions.crypt(coalesce(password, ''), secret) is distinct from secret)
    or (secret is null and not exists (select from auth.sessions s
      where s.id = (auth.jwt() ->> 'session_id')::uuid and s.created_at > now() - interval '10 minutes'))
  then
    perform app.log_access(me, 'export_refused');
    return jsonb_build_object('error', 'invalid_credentials');
  end if;
  perform app.log_access(me, 'export');
  return app.export_data() || jsonb_build_object('access_log',
    (select coalesce(jsonb_agg(jsonb_build_object('what', l.what, 'at', l.at, 'ip', host(l.ip)) order by l.id), '[]')
      from app.access_log l where l.person = me));
end $$;

select app.expose();
