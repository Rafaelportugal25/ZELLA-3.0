/* Who reviews the reports, what they may do, and how a person answers a decision. */

alter table public.moderation_actions
  add column until timestamptz,
  add column appeal_answer text check (length(appeal_answer) <= 1000),
  add column appeal_accepted boolean,
  add column appeal_answered_at timestamptz;
create index on public.moderation_actions (appealed_at) where appeal is not null and appeal_answered_at is null;

-- Everybody who moderates passes here: the role and the second factor, asked at each call.
create function app.require_staff() returns uuid
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if not app.is_staff() then perform app.fail('not_allowed'); end if;
  return auth.uid();
end $$;
create function app.audit(what text, target text, target_id text, details jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, target, target_id, details)
  values (auth.uid(), what, target, target_id, coalesce(details, '{}'));
$$;
create function app.state_of(target public.report_target, item uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case target
    when 'post' then (select state::text from public.posts where id = item)
    when 'comment' then (select state::text from public.comments where id = item)
    when 'story' then (select state::text from public.story_frames where id = item)
    when 'message' then (select state::text from public.messages where id = item)
    when 'community' then (select state::text from public.communities where id = item)
    when 'event' then (select state::text from public.events where id = item)
    when 'profile' then (select status::text from public.profiles where id = item)
  end;
$$;
create function app.target_name(target public.report_target) returns text
language sql immutable set search_path = '' as $$
  select case target when 'post' then 'Seu post' when 'comment' then 'Seu comentário'
    when 'story' then 'Seu story' when 'message' then 'Sua mensagem' when 'profile' then 'Seu perfil'
    when 'community' then 'Sua comunidade' when 'event' then 'Seu evento' end;
$$;

-- What waits for somebody. The dangerous first, then the most reported, then the oldest.
-- Who reported never shows: a moderator does not need it to decide.
create function rpc.moderation_queue() returns jsonb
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
      'text', left(coalesce(w.snapshot ->> 'text', w.snapshot ->> 'body',
        concat_ws(' · ', w.snapshot ->> 'name', w.snapshot ->> 'headline', w.snapshot ->> 'description', w.snapshot ->> 'bio')), 2000),
      'images', coalesce(case when jsonb_typeof(w.snapshot -> 'images') = 'array' then w.snapshot -> 'images' end,
        case when w.snapshot ->> 'photo' is not null then jsonb_build_array(w.snapshot -> 'photo') end, '[]'),
      'subject', case when p.id is not null then jsonb_build_object('id', p.id, 'name', p.name, 'status', p.status,
        'decisions', (select count(*) from public.moderation_actions a where a.subject_id = p.id
          and a.action in ('remove', 'warn', 'suspend') and a.appeal_accepted is not true)) end)
      order by w.urgent desc, w.total desc, w.since), '[]')
    from waiting w left join public.profiles p on p.id = w.subject_id
  );
end $$;

create function rpc.moderate(target public.report_target, item uuid, action text, note text default null,
  days int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_staff(); subject uuid; until timestamptz; told text; done uuid;
  my_role text := (select role from app.staff where user_id = auth.uid());
begin
  if action not in ('remove', 'restore', 'warn', 'suspend', 'reinstate', 'dismiss') then perform app.fail('invalid'); end if;
  if days is not null and days not between 1 and 365 then perform app.fail('invalid'); end if;
  -- The author may have erased it: the report still knows who it was.
  subject := coalesce(app.author_of(target, item), (select r.subject_id from public.reports r
    where r.target = moderate.target and r.target_id = item and r.subject_id is not null limit 1));
  if subject is null and action <> 'dismiss' then perform app.fail('not_found'); end if;
  if subject = me then perform app.fail('not_allowed'); end if;
  if my_role <> 'admin' and exists (select from app.staff where user_id = subject) then perform app.fail('not_allowed'); end if;
  if target = 'profile' and action in ('remove', 'restore') then perform app.fail('invalid'); end if;

  if action = 'remove' then perform app.set_state(target, item, 'removed');
  elsif action = 'restore' then perform app.set_state(target, item, 'visible');
  elsif action = 'dismiss' and app.state_of(target, item) = 'under_review' then perform app.set_state(target, item, 'visible');
  elsif action = 'suspend' then
    until := now() + make_interval(days => days);
    -- The content that led to it goes too.
    if target <> 'profile' then perform app.set_state(target, item, 'removed'); end if;
    update public.profiles set status = 'suspended', suspended_until = until where id = subject and status <> 'underage';
  elsif action = 'reinstate' then
    update public.profiles set status = 'active', suspended_until = null where id = subject and status = 'suspended';
  elsif action = 'warn' and app.state_of(target, item) = 'under_review' then perform app.set_state(target, item, 'visible');
  end if;

  update public.reports r set resolved_at = now(),
    state = case when action in ('remove', 'warn', 'suspend') then 'upheld' else 'dismissed' end
  where r.target = moderate.target and r.target_id = item and r.state = 'open';
  insert into public.moderation_actions (moderator_id, subject_id, target, target_id, action, note, until)
  values (me, subject, target, item, action, nullif(trim(note), ''), until) returning id into done;
  perform app.audit('moderation.' || action, target::text, item::text,
    jsonb_build_object('subject', subject, 'days', days, 'decision', done));

  told := case action
    when 'remove' then app.target_name(target) || ' saiu do ar por não seguir as regras'
    when 'warn' then 'Você recebeu um aviso da moderação'
    when 'suspend' then 'Sua conta foi suspensa ' || coalesce('por ' || days || case when days = 1 then ' dia' else ' dias' end, 'sem prazo')
    when 'reinstate' then 'Sua conta voltou ao normal'
    when 'restore' then app.target_name(target) || ' voltou ao ar' end;
  if told is not null then
    perform app.notify(subject, 'moderation', null, 'moderation:' || done, told, null, '/decisions');
  end if;
end $$;

-- What the moderation decided about me. The name of who decided does not go along.
create function rpc.my_decisions() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'target', a.target, 'action', a.action, 'note', a.note,
    'until', a.until, 'createdAt', a.created_at, 'appeal', a.appeal, 'answer', a.appeal_answer,
    'accepted', a.appeal_accepted) order by a.created_at desc), '[]')
  from public.moderation_actions a
  where a.subject_id = auth.uid() and a.action <> 'dismiss';
$$;
-- Once for each decision, in 30 days. A suspended person may too: it is the way out.
create function rpc.appeal(decision uuid, body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if length(trim(coalesce(body, ''))) not between 3 and 1000 then perform app.fail('invalid'); end if;
  update public.moderation_actions set appeal = trim(body), appealed_at = now()
  where id = decision and subject_id = auth.uid() and appeal is null
    and action in ('remove', 'warn', 'suspend') and created_at > now() - interval '30 days';
  if not found then perform app.fail('not_allowed'); end if;
end $$;

create function rpc.appeals() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_staff();
  return (select coalesce(jsonb_agg(x.line), '[]') from (
    select jsonb_build_object('id', a.id, 'target', a.target, 'targetId', a.target_id, 'action', a.action,
      'note', a.note, 'appeal', a.appeal, 'appealedAt', a.appealed_at, 'isMine', a.moderator_id = auth.uid(),
      'subject', jsonb_build_object('id', p.id, 'name', p.name)) as line
    from public.moderation_actions a join public.profiles p on p.id = a.subject_id
    where a.appeal is not null and a.appeal_answered_at is null order by a.appealed_at limit 100) x);
end $$;
create function rpc.answer_appeal(decision uuid, accept boolean, answer text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_staff(); a public.moderation_actions;
begin
  select * into a from public.moderation_actions where id = decision and appeal is not null
    and appeal_answered_at is null for update;
  if a.id is null then perform app.fail('not_found'); end if;
  if a.subject_id = me then perform app.fail('not_allowed'); end if;
  update public.moderation_actions set appeal_accepted = accept, appeal_answer = nullif(trim(answer), ''),
    appeal_answered_at = now() where id = decision;
  if accept then
    if a.action in ('remove', 'suspend') and a.target <> 'profile' and app.state_of(a.target, a.target_id) = 'removed'
    then perform app.set_state(a.target, a.target_id, 'visible'); end if;
    -- Another suspension, decided for another reason, still stands.
    if a.action = 'suspend' and not exists (select from public.moderation_actions o where o.subject_id = a.subject_id
      and o.id <> a.id and o.action = 'suspend' and o.appeal_accepted is not true and o.created_at > a.created_at)
    then update public.profiles set status = 'active', suspended_until = null where id = a.subject_id and status = 'suspended'; end if;
  end if;
  perform app.audit('appeal.' || case when accept then 'accepted' else 'refused' end, a.target::text, a.target_id::text,
    jsonb_build_object('subject', a.subject_id, 'decision', a.id));
  perform app.notify(a.subject_id, 'moderation', null, 'appeal:' || a.id,
    case when accept then 'Sua contestação foi aceita' else 'Sua contestação foi analisada e a decisão continua' end, null, '/decisions');
end $$;

create function rpc.moderation_log() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform app.require_staff();
  return (select coalesce(jsonb_agg(x.line), '[]') from (
    select jsonb_build_object('id', l.id::text, 'action', l.action, 'target', l.target, 'createdAt', l.created_at,
      'actor', (select name from public.profiles where id = l.actor_id),
      'subject', (select name from public.profiles where id = (l.details ->> 'subject')::uuid)) as line
    from public.audit_log l order by l.id desc limit 100) x);
end $$;

-- News: only what somebody of the team wrote, with the source and the link.
create function rpc.save_news(id uuid, news jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := app.require_staff();
begin
  insert into public.news as n (id, section, title, summary, source, url, minutes, sport, published_at, is_published, created_by)
  values (save_news.id, news ->> 'section', trim(news ->> 'title'), trim(news ->> 'summary'), trim(news ->> 'source'),
    trim(news ->> 'url'), greatest(1, ceil(length(news ->> 'summary') / 900.0))::int, (news ->> 'sport')::public.sport_id,
    now(), true, me)
  on conflict on constraint news_pkey do update set section = excluded.section, title = excluded.title, summary = excluded.summary,
    source = excluded.source, url = excluded.url, minutes = excluded.minutes, sport = excluded.sport;
  perform app.audit('news.save', 'news', save_news.id::text);
end $$;
create function rpc.remove_news(id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform app.require_staff();
  update public.news n set is_published = false where n.id = remove_news.id;
  if not found then perform app.fail('not_found'); end if;
  perform app.audit('news.remove', 'news', remove_news.id::text);
end $$;

-- The team sees the pictures of what was reported, and only those.
create function app.is_reported_file(bucket text, path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.is_staff() and exists (
    select from public.reports r
    where r.subject_id::text = split_part(path, '/', 1) and r.state = 'open'
      and (r.snapshot -> 'images' ? ref or r.snapshot ->> 'photo' = ref)
  ) from (select 'storage:' || bucket || '/' || regexp_replace(path, '-s\.jpg$', '.jpg') as ref) x;
$$;
revoke execute on all functions in schema app from public, anon;
grant execute on function app.is_reported_file(text, text) to authenticated;
create policy "zella: reported, for the team" on storage.objects for select to authenticated
  using (bucket_id in ('posts', 'stories') and app.is_reported_file(bucket_id, name));

revoke execute on all functions in schema rpc from anon;
select app.expose();
