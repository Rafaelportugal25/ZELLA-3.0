/* A workout whose post is under review, or was removed, is not a way around it. */

create function app.is_held(activity uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select from public.posts where activity_id = activity and state <> 'visible');
$$;
revoke execute on function app.is_held(uuid) from public, anon;
grant execute on function app.is_held(uuid) to authenticated;
create policy "not while its post is under review" on public.activities as restrictive for select to authenticated
  using (user_id = (select auth.uid()) or not app.is_held(id));

create or replace function rpc.activities(person uuid default null, since timestamptz default null, max_rows int default 200)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); owner uuid := coalesce(person, auth.uid()); result jsonb;
begin
  if owner <> v.id and not app.can_see(owner, 'public') then perform app.fail('not_found'); end if;
  if not app.can_see_section(owner, 'activity') then return '[]'; end if;
  select coalesce(jsonb_agg(app.activity_json(a) order by a.started_at desc), '[]') into result
  from (
    select * from public.activities a where a.user_id = owner
      and (owner = v.id or not app.is_held(a.id))
      and (since is null or a.started_at >= since)
      and (owner = v.id or a.visibility = 'public' or (a.visibility = 'connections' and owner = any (v.connected)))
    order by a.started_at desc limit least(greatest(max_rows, 1), 1000)
  ) a;
  return result;
end $$;
create or replace function rpc.get_activity(id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v app.viewer := app.scope(); a public.activities; p public.posts; near public.activities; result jsonb;
begin
  select * into a from public.activities x where x.id = get_activity.id;
  if a.id is null or not app.can_see(a.user_id, a.visibility) or not app.can_see_section(a.user_id, 'activity')
    or (a.user_id <> v.id and app.is_held(a.id)) then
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
        and (a.user_id = v.id or not app.is_held(a.id))) end,
    'event', case when m.attachment_kind = 'event' then (select app.event_json(e) from public.events e
      where e.id = m.attachment_id and app.can_see_event(e.id)) end,
    'post', case when m.attachment_kind = 'post' then (select app.post_view(p, v) from public.posts p
      where p.id = m.attachment_id and app.can_see_post(p.id)) end,
    'community', case when m.attachment_kind = 'community' then (select app.community_json(c) from public.communities c
      where c.id = m.attachment_id and app.can_see_community(c.id)) end));
$$;

/* The agenda of one community, page by page. */

drop function rpc.events(public.city_id, public.sport_id, boolean, boolean, boolean, text, int);
create function rpc.events(in_city public.city_id default null, with_sport public.sport_id default null,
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
    where (e.state = 'visible' or e.created_by = v.id) and (not c.is_private or m.user_id is not null or r.user_id is not null)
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
end $$;

select app.expose();
