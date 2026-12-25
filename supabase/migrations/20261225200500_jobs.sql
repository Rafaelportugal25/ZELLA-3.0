/* What happens on its own. The times are UTC: midnight in Brazil is 03:00. */

-- The position of each community on Monday; the arrow of the ranking compares with it.
create function app.save_ranking() returns void
language sql security definer set search_path = '' as $$
  insert into public.community_rank_snapshots (community_id, week, position, points)
  select r.community_id, date_trunc('week', app.local_day(now()))::date, r."position", r.points
  from unnest(enum_range(null::public.city_id)) city, app.city_ranking(city) r
  on conflict do nothing;
$$;

create function app.clean_up() returns void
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
  delete from public.community_rank_snapshots where week < app.local_day(now()) - 60;
  update public.profiles set status = 'active', suspended_until = null
  where status = 'suspended' and suspended_until < now();
end $$;

-- A streak ends without anybody writing: the medals and the XP already paid stay.
revoke execute on function app.save_ranking(), app.clean_up() from public, anon, authenticated;
select cron.schedule('save-ranking', '10 3 * * 1', 'select app.save_ranking()');
select cron.schedule('clean-up', '40 * * * *', 'select app.clean_up()');
