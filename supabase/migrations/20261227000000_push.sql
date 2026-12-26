/* Notices on the phone. The queue only points to what happened; the words are made at the moment of
   sending, so what was read, erased, blocked or silenced in between never goes out. The lock screen can
   be read by anybody: no health, no money and no message text, unless the person asked for the text. */

create table app.push_queue (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  notification_id uuid references public.notifications on delete cascade,
  message_id uuid references public.messages on delete cascade,
  -- One notice for each subject on the phone: the newest takes the place of the other.
  topic text not null,
  send_at timestamptz not null,
  claimed_at timestamptz,
  attempts int not null default 0,
  check ((notification_id is null) <> (message_id is null)),
  unique (user_id, topic)
);
create index on app.push_queue (send_at);
create index on app.push_queue (notification_id);
create index on app.push_queue (message_id);
alter table app.push_queue enable row level security;
-- The service tells later whether a phone still exists.
create table app.push_receipts (
  id text primary key check (length(id) <= 100),
  token text not null references public.push_tokens on delete cascade,
  created_at timestamptz not null default now()
);
create index on app.push_receipts (token);
create index on app.push_receipts (created_at);
alter table app.push_receipts enable row level security;

-- From ten at night to seven in the morning nothing rings: it waits.
create function app.push_time(moment timestamptz) returns timestamptz
language sql stable set search_path = '' as $$
  select case when extract(hour from local) >= 22 then (local::date + 1 + time '07:00') at time zone 'America/Sao_Paulo'
    when extract(hour from local) < 7 then (local::date + time '07:00') at time zone 'America/Sao_Paulo'
    else moment end
  from (select moment at time zone 'America/Sao_Paulo' as local) x;
$$;

create function app.queue_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.read_at is not null or not exists (select from public.push_tokens where user_id = new.user_id) then return null; end if;
  insert into app.push_queue as q (user_id, notification_id, topic, send_at)
  values (new.user_id, new.id, new.group_key, app.push_time(now()))
  on conflict (user_id, topic) do update
  set notification_id = excluded.notification_id, send_at = excluded.send_at, claimed_at = null, attempts = 0;
  if app.push_time(now()) = now() then perform app.call_function('push'); end if;
  return null;
end $$;
create trigger push after insert or update of text on public.notifications
for each row execute function app.queue_notification();

create function app.queue_message() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Who has not accepted the conversation yet is not called by it.
  insert into app.push_queue as q (user_id, message_id, topic, send_at)
  select m.user_id, new.id, 'thread:' || new.thread_id, app.push_time(now()) from public.thread_members m
  where m.thread_id = new.thread_id and m.user_id <> new.author_id and m.state = 'active'
    and exists (select from public.push_tokens p where p.user_id = m.user_id)
  on conflict (user_id, topic) do update
  set message_id = excluded.message_id, send_at = excluded.send_at, claimed_at = null, attempts = 0;
  if found and app.push_time(now()) = now() then perform app.call_function('push'); end if;
  return null;
end $$;
create trigger push after insert on public.messages for each row execute function app.queue_message();

-- What goes out, or null when it no longer should.
create function app.push_text(q app.push_queue) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare n public.notifications; m public.messages; prefs public.user_prefs; author text; place text; line text;
begin
  if not exists (select from public.profiles where id = q.user_id and status = 'active') then return null; end if;
  select * into prefs from public.user_prefs where user_id = q.user_id;
  if q.notification_id is not null then
    select * into n from public.notifications where id = q.notification_id and read_at is null;
    if not found or (n.kind <> 'moderation' and n.kind = any (coalesce(prefs.silenced, '{}')))
      or (n.actor_id is not null and (app.is_blocked(q.user_id, n.actor_id)
        or exists (select from public.mutes where user_id = q.user_id and muted_id = n.actor_id))) then return null; end if;
    line := case
      when n.kind = 'moderation' then 'Você tem um aviso da equipe ZELLA.'
      when n.kind = 'record' then 'Você tem uma novidade nos seus recordes.'
      when n.kind = 'plan' then 'Você tem uma novidade no seu plano.'
      when n.group_key ~ '^(order|refund):' then 'Você tem uma novidade em uma inscrição.'
      else concat_ws(' ', (select name from public.profiles where id = n.actor_id), n.text) end;
    return jsonb_build_object('title', 'ZELLA', 'body', left(line, 180), 'href', n.href);
  end if;
  select * into m from public.messages where id = q.message_id and state = 'visible';
  if not found or app.is_blocked(q.user_id, m.author_id)
    or exists (select from public.mutes where user_id = q.user_id and muted_id = m.author_id)
    or not exists (select from public.thread_members where thread_id = m.thread_id and user_id = q.user_id
      and state = 'active' and last_read_at < m.created_at) then return null; end if;
  select name into author from public.profiles where id = m.author_id;
  select c.name into place from public.threads t join public.communities c on c.id = t.community_id where t.id = m.thread_id;
  if place is not null and 'community' = any (coalesce(prefs.silenced, '{}')) then return null; end if;
  return jsonb_build_object('title', coalesce(place, 'ZELLA'), 'href', '/messages/' || m.thread_id, 'body',
    case when coalesce(prefs.show_message_text, false) and m.text <> '' then left(author || ': ' || m.text, 180)
      else author || ' mandou uma mensagem' end);
end $$;

create function app.push_claim(max_rows int default 200) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare q app.push_queue; line jsonb; result jsonb := '[]';
begin
  delete from app.push_queue where attempts >= 5 or send_at < now() - interval '1 day';
  -- What was late, or is being tried again, does not ring at night either. Only the tests turn this off.
  if app.push_time(now()) <> now() and app.setting('push_always') is distinct from 'true' then return result; end if;
  for q in update app.push_queue p set claimed_at = clock_timestamp(), attempts = attempts + 1
    where p.id in (select id from app.push_queue where send_at <= now()
      and (claimed_at is null or claimed_at < now() - interval '5 minutes') order by send_at limit max_rows for update skip locked)
    returning p.*
  loop
    line := app.push_text(q);
    if line is null then delete from app.push_queue where id = q.id;
    else result := result || jsonb_build_array(line || jsonb_build_object('id', q.id, 'claim', q.claimed_at, 'topic', q.topic,
      'to', (select coalesce(jsonb_agg(token), '[]') from public.push_tokens where user_id = q.user_id)));
    end if;
  end loop;
  return result;
end $$;
-- `sent`: [{id, claim}], `later`: the same, for another try, `tickets`: [{id, token}], `dead`: tokens.
create function app.push_done(sent jsonb, later jsonb, tickets jsonb, dead text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- A newer one may have taken the place while this was on its way: that one stays.
  delete from app.push_queue q using jsonb_array_elements(sent) s
  where q.id = (s ->> 'id')::bigint and q.claimed_at = (s ->> 'claim')::timestamptz;
  update app.push_queue q set claimed_at = null, send_at = app.push_time(now() + q.attempts * interval '1 minute')
  from jsonb_array_elements(later) s where q.id = (s ->> 'id')::bigint and q.claimed_at = (s ->> 'claim')::timestamptz;
  delete from public.push_tokens where token = any (dead);
  insert into app.push_receipts (id, token)
  select t ->> 'id', t ->> 'token' from jsonb_array_elements(tickets) t
  where exists (select from public.push_tokens p where p.token = t ->> 'token') on conflict do nothing;
end $$;
create function app.push_receipts_due() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(id), '[]') from (select id from app.push_receipts
    where created_at < now() - interval '15 minutes' order by created_at limit 1000) x;
$$;
create function app.push_receipts_done(seen text[], dead text[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- A phone that came back after this notice was sent is a new one.
  delete from public.push_tokens p using app.push_receipts r
  where r.id = any (dead) and p.token = r.token and p.updated_at <= r.created_at;
  delete from app.push_receipts where id = any (seen) or created_at < now() - interval '1 day';
end $$;

-- The functions of the server only see `public`.
create function public.push_claim() returns jsonb language sql security invoker set search_path = '' as $$ select app.push_claim(); $$;
create function public.push_done(sent jsonb, later jsonb, tickets jsonb, dead text[]) returns void
language sql security invoker set search_path = '' as $$ select app.push_done(sent, later, tickets, dead); $$;
create function public.push_receipts_due() returns jsonb
language sql stable security invoker set search_path = '' as $$ select app.push_receipts_due(); $$;
create function public.push_receipts_done(seen text[], dead text[]) returns void
language sql security invoker set search_path = '' as $$ select app.push_receipts_done(seen, dead); $$;

/* ---------- The phone of the person ---------- */

create function rpc.register_push(token text, platform text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_me();
begin
  if token !~ '^Expo(nent)?PushToken\[[A-Za-z0-9_:-]{10,150}\]$' or platform not in ('ios', 'android') then perform app.fail('invalid'); end if;
  perform app.hit('push', 60, interval '1 hour');
  -- A phone belongs to who is in the app now.
  insert into public.push_tokens as p (token, user_id, platform) values (register_push.token, me, register_push.platform)
  on conflict on constraint push_tokens_pkey do update set user_id = me, platform = excluded.platform, updated_at = now();
  delete from public.push_tokens p where p.user_id = me and p.token not in (
    select l.token from public.push_tokens l where l.user_id = me order by l.updated_at desc, l.token limit 10);
end $$;
-- `which`: this phone, the others, or all of them.
create function rpc.forget_push(token text, which text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if which not in ('this', 'others', 'all') then perform app.fail('invalid'); end if;
  delete from public.push_tokens p where p.user_id = auth.uid() and case which
    when 'this' then p.token = forget_push.token
    when 'others' then p.token is distinct from forget_push.token else true end;
end $$;

select cron.schedule('push', '* * * * *', $$select app.call_function('push')
  where exists (select from app.push_queue where send_at <= now())
    or exists (select from app.push_receipts where created_at < now() - interval '15 minutes')$$);

revoke execute on all functions in schema app from anon;
do $$ declare f regprocedure; begin
  for f in select p.oid from pg_catalog.pg_proc p where p.proname in ('push_claim', 'push_done', 'push_receipts_due',
    'push_receipts_done', 'push_text', 'push_time', 'queue_notification', 'queue_message') and p.pronamespace in ('app'::regnamespace, 'public'::regnamespace)
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    if f::text ~ 'push_(claim|done|receipts)' then execute format('grant execute on function %s to service_role', f); end if;
  end loop;
end $$;
select app.expose();
