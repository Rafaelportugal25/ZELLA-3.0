/* The rest of the rights of the person: a complete copy, and one place that decides about age. */

/* ---------- Age ---------- */

-- Today the date is what the person tells. A stronger method changes the setting to "verified" and
-- calls app.confirm_age from a function of the server: nothing else in the database changes.
insert into app.settings values ('age_proof', '"declared"');
alter table public.profile_private add column age_verified_at timestamptz, add column age_method text;

create function app.age_ok(person uuid) returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select exists (
    select from public.profile_private v join public.profiles p using (id)
    where v.id = person and p.status <> 'underage' and app.age(v.birth_date) >= (app.setting('min_age'))::int
      and (app.setting('age_proof') #>> '{}' = 'declared' or v.age_verified_at is not null)
  );
$$;
create function app.confirm_age(person uuid, birth date, method text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.profile_private set birth_date = birth, age_verified_at = now(), age_method = method where id = person;
  if app.age(birth) < (app.setting('min_age'))::int then
    update public.profiles set status = 'underage' where id = person;
  end if;
end $$;
create function public.confirm_age(person uuid, birth date, method text) returns void
language sql security invoker set search_path = '' as $$ select app.confirm_age(person, birth, method); $$;
revoke execute on function public.confirm_age(uuid, date, text), app.confirm_age(uuid, date, text) from public, anon, authenticated;
grant execute on function public.confirm_age(uuid, date, text), app.confirm_age(uuid, date, text) to service_role;

create or replace function app.is_adult() returns boolean
language sql stable security definer parallel safe set search_path = '' as $$ select app.age_ok(auth.uid()); $$;
create or replace function app.can_write() returns boolean
language sql stable security definer parallel safe set search_path = '' as $$
  select app.age_ok(auth.uid())
    and exists (select from public.profiles where id = auth.uid() and onboarded and status = 'active');
$$;
create or replace function app.require_me() returns uuid
language plpgsql security definer set search_path = '' as $$
declare me public.profiles;
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  select * into me from public.profiles where id = auth.uid();
  if me.id is null then perform app.fail('signed_out'); end if;
  if not me.onboarded or not app.age_ok(me.id)
    or (me.status = 'suspended' and coalesce(me.suspended_until, 'infinity') > now())
  then perform app.fail('not_allowed'); end if;
  return me.id;
end $$;
create or replace function rpc.complete_onboarding() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then perform app.fail('signed_out'); end if;
  if not app.age_ok(auth.uid()) or not exists (
    select from public.profiles p
    where p.id = auth.uid() and p.status = 'active'
      and p.city is not null and p.neighborhood is not null and p.level is not null
      and cardinality(p.sports) > 0 and cardinality(p.times) > 0
  ) then perform app.fail('incomplete'); end if;
  update public.profiles set onboarded = true where id = auth.uid();
end $$;

/* ---------- My data ---------- */

create or replace function rpc.export_data() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); result jsonb; t record; rows_ jsonb;
begin
  if me is null then perform app.fail('signed_out'); end if;
  perform app.hit('export', 5, '1 day');
  result := jsonb_build_object('exported_at', now(),
    'account', (select jsonb_build_object('email', email, 'created_at', created_at, 'last_sign_in_at', last_sign_in_at)
      from auth.users where id = me),
    'birth_date', (select birth_date from public.profile_private where id = me));
  for t in select * from (values
    ('public', 'profiles', 'id'), ('public', 'user_prefs', 'user_id'), ('public', 'profile_visibility', 'user_id'),
    ('public', 'personal_records', 'user_id'), ('public', 'resume_items', 'user_id'),
    ('public', 'recommendations', 'user_id'), ('public', 'user_medals', 'user_id'),
    ('public', 'follows', 'follower_id'), ('public', 'mutes', 'user_id'), ('public', 'blocks', 'blocker_id'),
    ('public', 'activities', 'user_id'), ('public', 'xp_entries', 'user_id'), ('public', 'plan_days', 'user_id'),
    ('public', 'coach_messages', 'user_id'), ('public', 'communities', 'founder_id'),
    ('public', 'community_members', 'user_id'), ('public', 'challenge_participants', 'user_id'),
    ('public', 'event_rsvps', 'user_id'), ('public', 'event_checkins', 'user_id'), ('public', 'event_orders', 'user_id'),
    ('public', 'saved_events', 'user_id'), ('public', 'posts', 'author_id'), ('public', 'post_kudos', 'user_id'),
    ('public', 'comments', 'author_id'), ('public', 'comment_likes', 'user_id'), ('public', 'saved_posts', 'user_id'),
    ('public', 'story_frames', 'user_id'), ('public', 'messages', 'author_id'),
    ('public', 'message_reactions', 'user_id'), ('public', 'notifications', 'user_id'),
    ('public', 'search_history', 'user_id'), ('public', 'consents', 'user_id'), ('public', 'entitlements', 'user_id'),
    ('public', 'daily_points', 'user_id'), ('public', 'coach_changes', 'user_id'), ('public', 'hidden_posts', 'user_id'),
    ('public', 'paywall_claims', 'user_id'), ('public', 'story_views', 'user_id'), ('public', 'thread_members', 'user_id'),
    ('public', 'events', 'created_by'), ('public', 'challenges', 'created_by'),
    ('health', 'device_connections', 'user_id'), ('health', 'health_days', 'user_id')) x (space, name, owner)
  loop
    -- The names come from the list above, never from the person.
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]'') from (select * from %I.%I where %I = $1 limit 50000) x',
      t.space, t.name, t.owner) into rows_ using me;
    result := result || jsonb_build_object(t.name, rows_);
  end loop;
  return result || jsonb_build_object(
    'connections', (select coalesce(jsonb_agg(to_jsonb(c)), '[]') from public.connections c where me in (low_id, high_id)),
    'activity_routes', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.activity_routes r
      join public.activities a on a.id = r.activity_id where a.user_id = me),
    'recommendations_i_wrote', (select coalesce(jsonb_agg(to_jsonb(r)), '[]') from public.recommendations r where r.author_id = me),
    -- Which phone receives the notices, without the address of it.
    'push_tokens', (select coalesce(jsonb_agg(jsonb_build_object('platform', platform, 'updated_at', updated_at)), '[]')
      from public.push_tokens where user_id = me),
    'decisions_about_me', rpc.my_decisions(),
    'reports_i_made', (select coalesce(jsonb_agg(jsonb_build_object('target', target, 'reason', reason,
      'details', details, 'created_at', created_at)), '[]') from public.reports where reporter_id = me));
end $$;

revoke execute on all functions in schema app from anon;
select app.expose();
