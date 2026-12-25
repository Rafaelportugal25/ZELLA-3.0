/* ---------- Who sees what ----------
   app.can_see is the only place that decides it. Every policy and every read goes through it.
   These functions run with the rights of the owner because they read blocks and settings the
   caller cannot read, and because a policy that queries its own table would never end. */

create function app.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (select from public.blocks where blocker_id = a and blocked_id = b)
      or exists (select from public.blocks where blocker_id = b and blocked_id = a);
$$;
create function app.are_connected(a uuid, b uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (
    select from public.connections
    where low_id = least(a, b) and high_id = greatest(a, b) and accepted_at is not null
  );
$$;
-- Who may look around: an adult, by the date they told. Google and Apple do not tell it.
create function app.is_adult() returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (
    select from public.profiles p join public.profile_private v using (id)
    where p.id = auth.uid() and p.status <> 'underage' and v.birth_date is not null
  );
$$;
-- Who may write: with the profile complete and not suspended.
create function app.can_write() returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (select from public.profiles where id = auth.uid() and onboarded and status = 'active');
$$;
create function app.my_blocks() returns setof uuid
language sql stable security definer parallel safe set search_path = '' as $$
  select blocked_id from public.blocks where blocker_id = auth.uid()
  union select blocker_id from public.blocks where blocked_id = auth.uid();
$$;
create function app.can_see(owner uuid, visible_to public.visibility) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select case
    when auth.uid() is null or owner is null then false
    when owner = auth.uid() then true
    when visible_to = 'private' or not app.is_adult() then false
    else not app.is_blocked(auth.uid(), owner)
      and exists (select from public.profiles where id = owner and onboarded and status = 'active')
      and (visible_to = 'public' or app.are_connected(auth.uid(), owner))
  end;
$$;
create function app.section_visibility(owner uuid, wanted public.profile_section)
returns public.visibility
language sql stable security definer parallel safe set search_path = '' as $$
  select coalesce(
    (select visibility from public.profile_visibility where user_id = owner and section = wanted),
    case when wanted = 'health' then 'private' else 'public' end::public.visibility
  );
$$;
create function app.can_see_section(owner uuid, wanted public.profile_section) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select app.can_see(owner, app.section_visibility(owner, wanted));
$$;

create function app.role_in(community uuid) returns public.member_role
language sql stable security definer parallel safe set search_path = '' as $$
  select role from public.community_members
  where community_id = community and user_id = auth.uid() and state = 'active';
$$;
-- A private community shows its card to everyone and what happens inside only to its members.
create function app.can_see_community(community uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select app.is_adult() and exists (
    select from public.communities
    where id = community and (state = 'visible' or founder_id = auth.uid())
  );
$$;
create function app.can_see_inside(community uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select app.is_adult() and exists (
    select from public.communities c
    where c.id = community and (c.state = 'visible' or c.founder_id = auth.uid())
      and (c.founder_id is null or not app.is_blocked(auth.uid(), c.founder_id))
      and (not c.is_private or app.role_in(c.id) is not null)
  );
$$;
create function app.can_see_event(event uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select app.is_adult() and exists (
    select from public.events e
    where e.id = event and (e.state = 'visible' or e.created_by = auth.uid())
      and (e.created_by is null or not app.is_blocked(auth.uid(), e.created_by))
      and (app.can_see_inside(e.community_id)
        -- Who paid still needs the address after leaving the community.
        or exists (select from public.event_orders where event_id = e.id and user_id = auth.uid()
          and state in ('paid', 'disputed')))
  );
$$;
create function app.can_see_post(post uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (
    select from public.posts p
    where p.id = post
      and (p.author_id = auth.uid() or (
        p.state = 'visible'
        and app.can_see(p.author_id, p.visibility)
        and (p.community_id is null or app.can_see_inside(p.community_id))
        and (p.event_id is null or app.can_see_event(p.event_id))
        and (p.activity_id is null or app.can_see_section(p.author_id, 'activity'))
      ))
  );
$$;
create function app.is_in_thread(thread uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (select from public.thread_members where thread_id = thread and user_id = auth.uid());
$$;
create function app.is_staff() returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  -- The second factor is part of the rule, not only of the screen.
  select exists (select from app.staff where user_id = auth.uid())
    and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;
create function app.is_pro(person uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (
    select from public.entitlements
    where user_id = person and is_active
      and (current_period_end is null or current_period_end > now() - interval '1 day')
  );
$$;
create function app.setting(name text) returns jsonb
language sql stable security definer parallel safe set search_path = '' as $$
  select value from app.settings where key = name;
$$;

revoke execute on all functions in schema app from public, anon;
grant execute on function app.can_see(uuid, public.visibility), app.is_adult(), app.can_write(),
  app.can_see_section(uuid, public.profile_section), app.can_see_community(uuid),
  app.can_see_inside(uuid), app.can_see_event(uuid), app.can_see_post(uuid),
  app.is_in_thread(uuid), app.is_staff(), app.role_in(uuid), app.my_blocks(),
  -- Used by check constraints and generated columns, which run as the caller.
  app.plain(text), app.is_image(text, uuid), app.are_images(text[], uuid), app.is_cover(jsonb, uuid),
  app.are_links(text[]), app.is_list(anycompatiblearray), app.are_short(text[], int), app.local_day(timestamptz), app.fail(text),
  app.touch()
  to authenticated, service_role;

/* ---------- Row level security ---------- */

do $$
declare name text;
begin
  for name in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', name);
  end loop;
end $$;

-- People. The counters, the XP, the state and the onboarding are not in the list of the update.
-- The goal is personal ("perder peso"); a race is told by rpc.get_user.
grant select (id, name, headline, bio, city, neighborhood, sports, level, times, photo, cover, links,
  pinned, onboarded, xp, connections_count, followers_count, created_at) on public.profiles to authenticated;
grant update (name, headline, bio, city, neighborhood, sports, level, times, goal_kind,
  goal_event_id, goal_date, photo, cover, links, pinned) on public.profiles to authenticated;
-- The same rule as app.can_see(id, 'public'), asked once for the whole reading and not for each row.
create policy "seen by who may see the person" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or ((select app.is_adult()) and onboarded and status = 'active'
    and id <> all (array(select app.my_blocks()))));
create policy "changed by the person" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and status = 'active')
  with check (id = (select auth.uid()));

grant select on public.profile_private to authenticated;
create policy "only the person" on public.profile_private for select to authenticated
  using (id = (select auth.uid()));

grant select, insert, update (theme, units, silenced, show_message_text) on public.user_prefs
  to authenticated;
create policy "read by the person" on public.user_prefs for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.user_prefs for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "changed by the person" on public.user_prefs for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, insert, update (visibility) on public.profile_visibility to authenticated;
create policy "read by the person" on public.profile_visibility for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.profile_visibility for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "changed by the person" on public.profile_visibility for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select, delete on public.personal_records to authenticated;
grant insert (user_id, sport, label, kind, value, date) on public.personal_records to authenticated;
create policy "follows the section" on public.personal_records for select to authenticated
  using (app.can_see_section(user_id, 'records'));
create policy "written by the person" on public.personal_records for insert to authenticated
  with check (user_id = (select auth.uid()) and not verified);
create policy "erased by the person" on public.personal_records for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, delete on public.resume_items to authenticated;
grant update (kind, title, starts_at, ends_at, result_sec, place) on public.resume_items
  to authenticated;
create policy "follows the section" on public.resume_items for select to authenticated
  using (app.can_see_section(user_id, 'resume'));
create policy "written by the person" on public.resume_items for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "changed by the person" on public.resume_items for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "erased by the person" on public.resume_items for delete to authenticated
  using (user_id = (select auth.uid()));

-- Who received one may take it down; writing goes through rpc.recommend.
grant select, delete on public.recommendations to authenticated;
create policy "follows the section" on public.recommendations for select to authenticated
  using (app.can_see_section(user_id, 'recommendations') and app.can_see(author_id, 'public'));
create policy "erased by both sides" on public.recommendations for delete to authenticated
  using ((select auth.uid()) in (user_id, author_id));

grant select on public.user_medals to authenticated;
create policy "follows the section" on public.user_medals for select to authenticated
  using (app.can_see_section(user_id, 'medals'));

-- Network: each one reads only their own rows, never the network of the others.
grant select on public.connections, public.follows, public.blocks to authenticated;
create policy "read by both sides" on public.connections for select to authenticated
  using ((select auth.uid()) in (low_id, high_id));
create policy "read by both sides" on public.follows for select to authenticated
  using ((select auth.uid()) in (follower_id, followed_id));
create policy "read by who blocked" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
grant select, insert, delete on public.mutes to authenticated;
create policy "read by the person" on public.mutes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.mutes for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "erased by the person" on public.mutes for delete to authenticated
  using (user_id = (select auth.uid()));

-- Training
grant select on public.activities, public.activity_routes, public.xp_entries, public.daily_points
  to authenticated;
create policy "the stricter of the workout and the section" on public.activities
  for select to authenticated
  using (app.can_see(user_id, visibility) and app.can_see_section(user_id, 'activity'));
create policy "only the person" on public.activity_routes for select to authenticated
  using (exists (
    select from public.activities a where a.id = activity_id and a.user_id = (select auth.uid())
  ));
create policy "only the person" on public.xp_entries for select to authenticated
  using (user_id = (select auth.uid()));
create policy "only the person" on public.daily_points for select to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, update (is_done, locked, has_workout, workout, is_changed), delete
  on public.plan_days to authenticated;
create policy "read by the person" on public.plan_days for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.plan_days for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "changed by the person" on public.plan_days for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "erased by the person" on public.plan_days for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.coach_messages to authenticated;
create policy "read by the person" on public.coach_messages for select to authenticated
  using (user_id = (select auth.uid()));
create policy "erased by the person" on public.coach_messages for delete to authenticated
  using (user_id = (select auth.uid()));
grant select on public.coach_changes to authenticated;
create policy "read by the person" on public.coach_changes for select to authenticated
  using (user_id = (select auth.uid()));

-- Communities and challenges
grant select on public.communities, public.community_members, public.community_rank_snapshots,
  public.challenges, public.challenge_participants to authenticated;
create policy "everyone sees the card" on public.communities for select to authenticated
  using (app.can_see_community(id));
create policy "seen from the inside" on public.community_members for select to authenticated
  using (user_id = (select auth.uid()) or (
    case when state = 'pending' then app.role_in(community_id) in ('founder', 'moderator')
      else app.can_see_inside(community_id) end
    and app.can_see(user_id, 'public')
  ));
create policy "everyone sees the ranking" on public.community_rank_snapshots
  for select to authenticated using (app.can_see_community(community_id));
create policy "seen from the inside" on public.challenges for select to authenticated
  using (app.can_see_inside(community_id));
create policy "seen from the inside" on public.challenge_participants for select to authenticated
  using (exists (
    select from public.challenges c where c.id = challenge_id and app.can_see_inside(c.community_id)
  ) and app.can_see(user_id, 'public'));

-- Events
grant select on public.events, public.event_lots, public.event_orders, public.event_rsvps,
  public.event_checkins to authenticated;
create policy "seen by who may see the event" on public.events for select to authenticated
  using (app.can_see_event(id));
create policy "seen by who may see the event" on public.event_lots for select to authenticated
  using (app.can_see_event(event_id));
create policy "only the buyer" on public.event_orders for select to authenticated
  using (user_id = (select auth.uid()));
create policy "seen by who may see the event" on public.event_rsvps for select to authenticated
  using (app.can_see_event(event_id) and app.can_see(user_id, 'public'));
create policy "only the person" on public.event_checkins for select to authenticated
  using (user_id = (select auth.uid()));
grant select, insert, delete on public.saved_events to authenticated;
create policy "read by the person" on public.saved_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.saved_events for insert to authenticated
  with check (user_id = (select auth.uid()) and app.can_see_event(event_id));
create policy "erased by the person" on public.saved_events for delete to authenticated
  using (user_id = (select auth.uid()));

-- Feed
-- Without with_ids: who else was there is told only to who may see those people.
grant select (id, author_id, type, text, title, sport, images, activity_id, event_id, community_id,
  challenge_id, news_id, points, visibility, state, kudos_count, comment_count, created_at, edited_at)
  on public.posts to authenticated;
grant select on public.news, public.post_kudos, public.comments, public.comment_likes,
  public.story_frames to authenticated;
create policy "published ones" on public.news for select to authenticated using (is_published);
create policy "seen by who may see the post" on public.posts for select to authenticated
  using (app.can_see_post(id));
create policy "seen with the post" on public.post_kudos for select to authenticated
  using (app.can_see_post(post_id) and app.can_see(user_id, 'public'));
create policy "seen with the post" on public.comments for select to authenticated
  using (app.can_see_post(post_id) and app.can_see(author_id, 'public')
    and (state = 'visible' or author_id = (select auth.uid())));
create policy "only mine" on public.comment_likes for select to authenticated
  using (user_id = (select auth.uid()));
create policy "for one day" on public.story_frames for select to authenticated
  using (user_id = (select auth.uid())
    or (expires_at > now() and state = 'visible' and app.can_see(user_id, 'public')));
grant select, insert, delete on public.saved_posts, public.hidden_posts to authenticated;
create policy "read by the person" on public.saved_posts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.saved_posts for insert to authenticated
  with check (user_id = (select auth.uid()) and app.can_see_post(post_id));
create policy "erased by the person" on public.saved_posts for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "read by the person" on public.hidden_posts for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.hidden_posts for insert to authenticated
  with check (user_id = (select auth.uid()) and app.can_see_post(post_id));
create policy "erased by the person" on public.hidden_posts for delete to authenticated
  using (user_id = (select auth.uid()));
grant select, insert on public.story_views to authenticated;
create policy "read by who saw and by the author" on public.story_views for select to authenticated
  using (user_id = (select auth.uid()) or exists (
    select from public.story_frames f where f.id = frame_id and f.user_id = (select auth.uid())
  ));
create policy "created by who saw" on public.story_views for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select from public.story_frames f where f.id = frame_id
  ));

-- Conversations
grant select on public.threads, public.thread_members, public.messages, public.message_reactions
  to authenticated;
create policy "only members" on public.threads for select to authenticated
  using (app.is_in_thread(id));
create policy "only members" on public.thread_members for select to authenticated
  using (app.is_in_thread(thread_id));
create policy "only members" on public.messages for select to authenticated
  using (app.is_in_thread(thread_id) and (author_id = (select auth.uid())
    or (state = 'visible' and app.can_see(author_id, 'public'))));
create policy "only members" on public.message_reactions for select to authenticated
  using (exists (
    select from public.messages m where m.id = message_id and app.is_in_thread(m.thread_id)
  ));

-- System
grant select (id, reporter_id, target, target_id, reason, details, state, created_at) on public.reports
  to authenticated;
grant select on public.notifications, public.moderation_actions, public.consents,
  public.entitlements to authenticated;
grant update (read_at), delete on public.notifications to authenticated;
create policy "only the person" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "marked by the person" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "erased by the person" on public.notifications for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "only who reported" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()));
-- What was decided about me, without who decided it: the column is not granted.
revoke select on public.moderation_actions from authenticated;
grant select (id, subject_id, target, target_id, action, note, appeal, appealed_at, created_at)
  on public.moderation_actions to authenticated;
create policy "only the subject" on public.moderation_actions for select to authenticated
  using (subject_id = (select auth.uid()) and action <> 'dismiss');
create policy "only the person" on public.consents for select to authenticated
  using (user_id = (select auth.uid()));
create policy "only the person" on public.entitlements for select to authenticated
  using (user_id = (select auth.uid()));
grant select, delete on public.search_history to authenticated;
grant select, insert, delete on public.paywall_claims to authenticated;
create policy "read by the person" on public.search_history for select to authenticated
  using (user_id = (select auth.uid()));
create policy "erased by the person" on public.search_history for delete to authenticated
  using (user_id = (select auth.uid()));
revoke delete on public.paywall_claims from authenticated;
create policy "read by the person" on public.paywall_claims for select to authenticated
  using (user_id = (select auth.uid()));
create policy "created by the person" on public.paywall_claims for insert to authenticated
  with check (user_id = (select auth.uid()));

-- What is written straight into the tables: only by active accounts, and within a limit.
create function app.cap_rows() returns trigger
language plpgsql security definer set search_path = '' as $$
declare total int;
begin
  if auth.uid() is null then return null; end if;
  execute format('select count(*) from public.%I where user_id = $1', tg_table_name) into total using auth.uid();
  if total > tg_argv[0]::int then perform app.fail('rate_limited'); end if;
  return null;
end $$;
do $$
declare item record;
begin
  for item in select * from (values ('personal_records', 100), ('resume_items', 100), ('plan_days', 800),
    ('mutes', 2000), ('saved_events', 1000), ('saved_posts', 5000), ('hidden_posts', 5000),
    ('story_views', 20000), ('paywall_claims', 10)) x (name, most)
  loop
    execute format('create policy "active accounts" on public.%I as restrictive for insert to authenticated
      with check ((select app.can_write()))', item.name);
    execute format('create trigger cap_rows after insert on public.%I for each statement
      execute function app.cap_rows(%L)', item.name, item.most);
  end loop;
end $$;

-- Only the server: no grant and no row for anybody else.
create policy "server only" on public.push_tokens for all to authenticated using (false);
create policy "server only" on public.payment_events for all to authenticated using (false);
create policy "server only" on public.audit_log for all to authenticated using (false);
create policy "server only" on public.rate_limits for all to authenticated using (false);
