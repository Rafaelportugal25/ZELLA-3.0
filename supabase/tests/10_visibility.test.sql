-- Who reads what, table by table, straight from the tables as the API would.
begin;
\ir helpers/world.psql
select no_plan();

-- Everything here belongs to Ana.
select t.login('bia');
select public.request_connection(t.id('ana'));
select t.login('ana');
select public.answer_connection(t.id('bia'), true);
select public.publish_activity(t.x(1), jsonb_build_object('sport', 'run', 'title', 'Pública', 'startedAt',
  now() - interval '3 hours', 'durationSec', 1800, 'distanceKm', 5, 'visibility', 'public'));
select public.publish_activity(t.x(2), jsonb_build_object('sport', 'run', 'title', 'Conexões', 'startedAt',
  now() - interval '26 hours', 'durationSec', 1800, 'visibility', 'connections'));
select public.publish_activity(t.x(3), jsonb_build_object('sport', 'yoga', 'title', 'Privada', 'startedAt',
  now() - interval '50 hours', 'durationSec', 1800, 'visibility', 'private'));
select public.publish_post(t.x(4), '{"type":"photo","sport":"run","text":"Olá"}');
select public.add_comment(t.x(5), t.x(4), 'Comentário da Ana');
select public.set_kudos(t.x(4), true, '🔥');
select public.set_comment_like(t.x(5), true);
select public.add_story(t.x(6), '{"sport":"run","text":"Hoje","gradient":"blue"}');
select public.create_community(t.x(7), '{"name":"Clube fechado","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"Só convidados","isPrivate":true}');
select public.create_challenge(t.x(8), jsonb_build_object('communityId', t.x(7), 'title', 'Cem km', 'sport', 'run',
  'unit', 'km', 'goal', 100, 'startsAt', now() - interval '1 day', 'endsAt', now() + interval '20 days'));
select public.create_event(t.x(9), jsonb_build_object('communityId', t.x(7), 'name', 'Treino fechado', 'sport', 'run',
  'neighborhood', 'Leblon', 'venue', 'Posto 12', 'lat', -22.98, 'lng', -43.22, 'startsAt', now() + interval '1 hour',
  'level', 'all', 'description', 'Venha', 'capacity', 10, 'price', 0));
select public.send_message(t.x(10), public.thread_with(t.id('bia')), 'Oi, Bia');
insert into public.saved_posts values (t.id('ana'), t.x(4));
insert into public.hidden_posts select t.id('ana'), id from public.posts where activity_id = t.x(1);
insert into public.saved_events values (t.id('ana'), t.x(9));
insert into public.mutes values (t.id('ana'), t.id('caio'));
insert into public.plan_days (user_id, day) values (t.id('ana'), current_date);
insert into public.paywall_claims values (t.id('ana'), 'goal_race');
insert into public.resume_items (user_id, kind, title, starts_at) values (t.id('ana'), 'race', 'Meia', now());
select public.set_section_visibility('{"records":"connections","resume":"private"}');
select public.block(t.id('davi'));
select t.login('bia');
select public.recommend(t.id('ana'), 'Treina muito');
select public.react_to_message(t.x(10), '💪');
select t.login('edu');
select public.set_member(t.x(7), true);
select t.login('fefe');
select public.set_member(t.x(7), true);
select t.login('ana');
select public.answer_member(t.x(7), t.id('edu'), true);
select public.set_moderator(t.x(7), t.id('edu'), true);
select t.root();
insert into public.search_history (user_id, query) values (t.id('ana'), 'leblon');
insert into public.activity_routes (activity_id, points) values (t.x(1), '[[-22.98,-43.22,0,0]]');
insert into public.event_checkins (event_id, user_id, method) values (t.x(9), t.id('ana'), 'code');
insert into public.coach_messages (user_id, is_mine, text) values (t.id('ana'), true, 'Oi');
insert into public.coach_messages (id, user_id, is_mine, text, change, state) values (t.x(11), t.id('ana'), false, 'Olá', '{}', 'applied');
insert into public.coach_changes (message_id, user_id, before) values (t.x(11), t.id('ana'), '{}');
insert into public.entitlements (user_id, provider, external_id, status, is_active) values (t.id('ana'), 'stripe', 'sub', 'active', true);
insert into public.reports (reporter_id, target, target_id, reason) values (t.id('ana'), 'profile', t.id('caio'), 'spam');
insert into public.moderation_actions (subject_id, target, target_id, action) values (t.id('ana'), 'post', t.x(4), 'warn');
insert into public.push_tokens values ('tok', t.id('ana'), 'ios');
insert into public.event_lots (id, event_id, name, price_cents, quantity) values (t.x(12), t.x(9), 'Pago', 5000, 2);
insert into public.event_orders (event_id, lot_id, user_id, price_cents, fee_cents, reserved_until)
  values (t.x(9), t.x(12), t.id('ana'), 5000, 500, now());
insert into public.community_rank_snapshots values (t.x(7), current_date, 1, 0);
insert into public.story_views (frame_id, user_id) values (t.x(6), t.id('ana'));
insert into public.rate_limits (user_id, action, window_start) values (t.id('ana'), 'x', now());
insert into public.payment_events (provider, id, type) values ('stripe', 'evt', 'x');
insert into public.audit_log (action) values ('x');
insert into public.news (section, title, summary, source, url, minutes, sport, published_at)
  values ('run', 'Rascunho', 'Ainda não publicada', 'Zella', 'https://example.com', 2, 'run', now());

-- Rows of Ana each one should see. `f` counts them; roles in the order of the columns.
create table t.matrix (what text, f text, ana int, bia int, caio int, davi int, edu int, fefe int);
grant select on t.matrix to authenticated, anon;
insert into t.matrix values
  ('profiles', $$from public.profiles where id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('profile_private', $$from public.profile_private where id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('user_prefs', $$from public.user_prefs where user_id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('profile_visibility', $$from public.profile_visibility where user_id = t.id('ana')$$, 2, 0, 0, 0, 0, 0),
  ('personal_records (connections)', $$from public.personal_records where user_id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('resume_items (private)', $$from public.resume_items where user_id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('recommendations', $$from public.recommendations where user_id = t.id('ana')$$, 1, 1, 1, 0, 1, 1),
  ('user_medals', $$from public.user_medals where user_id = t.id('ana') and medal_id = 'm_first'$$, 1, 1, 1, 0, 1, 1),
  ('connections', $$from public.connections where t.id('ana') in (low_id, high_id)$$, 1, 1, 0, 0, 0, 0),
  ('follows', $$from public.follows where follower_id = t.id('ana')$$, 1, 1, 0, 0, 0, 0),
  ('mutes', $$from public.mutes where user_id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('blocks', $$from public.blocks where blocker_id = t.id('ana')$$, 1, 0, 0, 0, 0, 0),
  ('activities', $$from public.activities where user_id = t.id('ana')$$, 3, 2, 1, 0, 1, 1),
  ('activity_routes', $$from public.activity_routes$$, 1, 0, 0, 0, 0, 0),
  ('xp_entries', $$from public.xp_entries where user_id = t.id('ana') and reason = 'community'$$, 1, 0, 0, 0, 0, 0),
  ('daily_points', $$from public.daily_points where user_id = t.id('ana') and seconds > 0 limit 1$$, 3, 0, 0, 0, 0, 0),
  ('plan_days', $$from public.plan_days$$, 1, 0, 0, 0, 0, 0),
  ('coach_messages', $$from public.coach_messages$$, 2, 0, 0, 0, 0, 0),
  ('coach_changes', $$from public.coach_changes$$, 1, 0, 0, 0, 0, 0),
  ('communities (card)', $$from public.communities where id = t.x(7)$$, 1, 1, 1, 1, 1, 1),
  ('community_members (active)', $$from public.community_members where community_id = t.x(7) and state = 'active'$$, 2, 0, 0, 0, 2, 0),
  ('community_members (pending)', $$from public.community_members where community_id = t.x(7) and state = 'pending'$$, 1, 0, 0, 0, 1, 1),
  ('community_rank_snapshots', $$from public.community_rank_snapshots$$, 1, 1, 1, 1, 1, 1),
  ('challenges', $$from public.challenges$$, 1, 0, 0, 0, 1, 0),
  ('challenge_participants', $$from public.challenge_participants$$, 1, 0, 0, 0, 1, 0),
  ('events', $$from public.events$$, 1, 0, 0, 0, 1, 0),
  ('event_lots', $$from public.event_lots$$, 2, 0, 0, 0, 2, 0),
  ('event_orders', $$from public.event_orders$$, 1, 0, 0, 0, 0, 0),
  ('event_rsvps', $$from public.event_rsvps$$, 1, 0, 0, 0, 1, 0),
  ('event_checkins', $$from public.event_checkins$$, 1, 0, 0, 0, 0, 0),
  ('saved_events', $$from public.saved_events$$, 1, 0, 0, 0, 0, 0),
  ('posts', $$from public.posts where author_id = t.id('ana')$$, 3, 3, 2, 0, 2, 2),
  ('post_kudos', $$from public.post_kudos$$, 1, 1, 1, 0, 1, 1),
  ('comments', $$from public.comments$$, 1, 1, 1, 0, 1, 1),
  ('comment_likes', $$from public.comment_likes$$, 1, 0, 0, 0, 0, 0),
  ('saved_posts', $$from public.saved_posts$$, 1, 0, 0, 0, 0, 0),
  ('hidden_posts', $$from public.hidden_posts$$, 1, 0, 0, 0, 0, 0),
  ('story_frames', $$from public.story_frames$$, 1, 1, 1, 0, 1, 1),
  ('story_views', $$from public.story_views$$, 1, 0, 0, 0, 0, 0),
  ('threads (direct)', $$from public.threads where direct_key is not null$$, 1, 1, 0, 0, 0, 0),
  ('threads (group)', $$from public.threads where community_id is not null$$, 1, 0, 0, 0, 1, 0),
  ('thread_members', $$from public.thread_members where user_id = t.id('ana')$$, 2, 1, 0, 0, 1, 0),
  ('messages', $$from public.messages$$, 1, 1, 0, 0, 0, 0),
  ('message_reactions', $$from public.message_reactions$$, 1, 1, 0, 0, 0, 0),
  ('notifications', $$from public.notifications where user_id = t.id('ana') and kind = 'connection' and group_key like 'recommend%'$$, 1, 0, 0, 0, 0, 0),
  ('search_history', $$from public.search_history$$, 1, 0, 0, 0, 0, 0),
  ('reports', $$from public.reports$$, 1, 0, 0, 0, 0, 0),
  ('consents', $$from public.consents where user_id = t.id('ana')$$, 2, 0, 0, 0, 0, 0),
  ('entitlements', $$from public.entitlements$$, 1, 0, 0, 0, 0, 0),
  ('paywall_claims', $$from public.paywall_claims$$, 1, 0, 0, 0, 0, 0),
  ('news (draft)', $$from public.news$$, 0, 0, 0, 0, 0, 0);

create function t.check_reads(who text) returns setof text language plpgsql as $$
declare row record; expected int; seen int;
begin
  for row in select m.*, to_jsonb(m) as all_ from t.matrix m loop
    expected := (row.all_ ->> who)::int;
    execute 'select count(*) ' || replace(row.f, ' limit 1', '') into seen;
    return next extensions.is(seen, expected, format('%s sees %s of %s', who, expected, row.what));
  end loop;
end $$;
grant execute on function t.check_reads(text) to authenticated;
grant usage on schema extensions to authenticated, anon;
select t.login('ana'); select t.check_reads('ana');
select t.login('bia'); select t.check_reads('bia');
select t.login('caio'); select t.check_reads('caio');
select t.login('davi'); select t.check_reads('davi');
select t.login('edu'); select t.check_reads('edu');
select t.login('fefe'); select t.check_reads('fefe');

-- The ones nobody reads, and the visitor, who reads nothing.
select t.login('ana');
select throws_ok('select * from public.' || name, '42501', null, name || ' is closed to everybody')
  from unnest(array['push_tokens', 'payment_events', 'audit_log', 'rate_limits']) name;
select throws_ok('select moderator_id from public.moderation_actions', '42501', null, 'who moderated stays secret');
select throws_ok('select * from health.health_days', '42501', null, 'health is out of reach');
select throws_ok('select * from app.secrets', '42501', null, 'the keys are out of reach');
select throws_ok('select * from app.staff', '42501', null, 'the staff list is out of reach');
select t.root();
create table t.names as select tablename::text as name from pg_tables where schemaname = 'public';
grant select on t.names to anon, authenticated;
select t.login('visitor');
select throws_ok('select 1 from public.' || quote_ident(name) || ' limit 1', '42501', null, 'a visitor cannot read ' || name) from t.names;

/* ---------- Writing ---------- */

-- Nobody changes or erases what is of somebody else, nor writes in their name.
select t.root();
create function t.rows_hit(statement text) returns int language plpgsql as $$
declare total int; begin execute statement; get diagnostics total = row_count; return total;
exception when insufficient_privilege then return 0; end $$;
grant execute on function t.rows_hit(text) to authenticated;
select t.login('caio');
select is(t.rows_hit('delete from public.' || quote_ident(name)), 0, 'a stranger erases nothing from ' || name)
  from t.names where name not in ('notifications', 'mutes');
select is(t.rows_hit($$update public.profiles set name = 'Invadida' where id = t.id('ana')$$), 0, 'a stranger does not rename');
select is(t.rows_hit($$update public.notifications set read_at = now() where user_id = t.id('ana')$$), 0, 'nor marks her notifications');
select is(t.rows_hit($$update public.plan_days set is_done = true$$), 0, 'nor her plan');
select is(t.rows_hit($$update public.resume_items set title = 'x'$$), 0, 'nor her résumé');
select throws_ok($$insert into public.saved_posts values (t.id('ana'), t.x(4))$$, '42501', null, 'nor saves in her name');
select throws_ok($$insert into public.plan_days (user_id, day) values (t.id('ana'), '2030-01-01')$$, '42501', null, 'nor plans in her name');
select throws_ok($$insert into public.resume_items (user_id, kind, title, starts_at) values (t.id('ana'), 'race', 'x', now())$$, '42501', null, 'nor writes her résumé');
select throws_ok($$insert into public.user_prefs (user_id) values (t.id('ana'))$$, '42501', null, 'nor sets her preferences');

-- What is worth points, money or access is not a column anybody can write, not even their own.
select t.login('ana');
select throws_ok('update public.profiles set ' || change || $$ where id = t.id('ana')$$, '42501', null, 'cannot set ' || change)
  from unnest(array['xp = 9999', 'onboarded = true', $$status = 'active'$$, 'connections_count = 50',
    'followers_count = 50', $$id = t.id('bia')$$, 'created_at = now()']) change;
select throws_ok(statement, '42501', null, 'denied: ' || left(statement, 60)) from unnest(array[
  $$insert into public.xp_entries (user_id, reason, source_id, amount) values (t.id('ana'), 'workout', 'x', 40)$$,
  $$insert into public.daily_points values (t.id('ana'), current_date, 90000, 9)$$,
  $$insert into public.entitlements (user_id, provider, external_id, status, is_active) values (t.id('ana'), 'stripe', 'y', 'active', true)$$,
  $$update public.entitlements set is_active = true$$,
  $$insert into public.user_medals values (t.id('ana'), 'm_100h')$$,
  $$insert into public.personal_records (user_id, sport, label, kind, value, date, verified) values (t.id('ana'), 'run', '1 km', 'time', 180, now(), true)$$,
  $$update public.personal_records set verified = true$$,
  $$insert into public.activities (user_id, sport, title, started_at, ended_at, duration_sec) values (t.id('ana'), 'run', 'x', now(), now(), 1)$$,
  $$update public.activities set source = 'watch'$$,
  $$update public.posts set kudos_count = 999$$,
  $$insert into public.posts (author_id, type, sport, text) values (t.id('ana'), 'photo', 'run', 'x')$$,
  $$update public.communities set member_count = 999$$,
  $$insert into public.community_members values (t.x(7), t.id('ana'), 'founder')$$,
  $$update public.community_members set role = 'founder'$$,
  $$update public.events set going_count = 0$$,
  $$update public.event_lots set price_cents = 0$$,
  $$insert into public.event_checkins (event_id, user_id, method) values (t.x(9), t.id('ana'), 'qr')$$,
  $$update public.event_orders set state = 'paid'$$,
  $$insert into public.messages (thread_id, author_id, text) values (t.x(1), t.id('ana'), 'x')$$,
  $$insert into public.notifications (user_id, kind, text, href, group_key) values (t.id('ana'), 'plan', 'x', '/plan', 'x')$$,
  $$update public.notifications set href = '/x'$$,
  $$insert into public.news (section, title, summary, source, url, minutes, sport, published_at) values ('run','Falsa','Falsa','Zella','https://x.y',1,'run',now())$$,
  $$update public.reports set state = 'dismissed'$$,
  $$insert into public.moderation_actions (target, target_id, action) values ('post', t.x(4), 'remove')$$
]) statement;

-- Another person is read by the function, that follows each section. The table gives only your own.
select t.login('bia');
select is(jsonb_array_length(public.get_user(t.id('ana')) -> 'records'), 1, 'a connection sees the records');
select is(jsonb_array_length(public.get_user(t.id('ana')) -> 'resume'), 0, 'and not the private résumé');
select t.login('caio');
select is(jsonb_array_length(public.get_user(t.id('ana')) -> 'records'), 0, 'a stranger sees no records');
select is(public.get_user(t.id('ana')) ->> 'id', t.id('ana')::text, 'but finds the profile');
select is((select count(*)::int from public.profiles), 1, 'nobody lists the people of the network');
select is((select count(*)::int from public.personal_records where user_id <> t.id('caio')) + (select count(*)::int from public.resume_items where user_id <> t.id('caio')), 0, 'nor by the records');

-- The one who was blocked finds nothing by the functions either.
select t.login('davi');
select throws_ok($$select public.request_connection(t.id('ana'))$$, 'P0001', 'not_found', 'blocked: cannot ask to connect');
select throws_ok($$select public.set_following(t.id('ana'), true)$$, 'P0001', 'not_found', 'blocked: cannot follow');
select throws_ok($$select public.thread_with(t.id('ana'))$$, 'P0001', 'not_found', 'blocked: cannot write');
select throws_ok($$select public.set_kudos(t.x(4), true)$$, 'P0001', 'not_found', 'blocked: cannot give kudos');
select throws_ok($$select public.add_comment(t.x(50), t.x(4), 'oi')$$, 'P0001', 'not_found', 'blocked: cannot comment');
select t.login('ana');
select throws_ok($$select public.thread_with(t.id('davi'))$$, 'P0001', 'not_found', 'and it works both ways');
select throws_ok($$select public.get_user(t.id('davi'))$$, 'P0001', 'not_found', 'who blocked does not see the other either');

select t.root();
select * from finish();
rollback;
