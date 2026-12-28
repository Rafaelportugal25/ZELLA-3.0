-- Live updates, routes, the copy of the data and the end of an account.
begin;
\ir helpers/world.psql
select no_plan();
create function t.told(who text) returns table (event text, payload jsonb) language sql security definer as $$
  select m.event, m.payload - 'id' from realtime.messages m where m.topic = 'user:' || t.id(who) order by m.inserted_at, m.id $$;
create function t.hush() returns void language sql security definer as $$ delete from realtime.messages $$;
create function t.line() returns jsonb language sql immutable as $$
  select jsonb_agg(jsonb_build_array(-22.98 + n * 0.00045, -43.22) order by n) from generate_series(0, 20) n $$;
grant execute on all functions in schema t to authenticated;

select t.login('ana'); select public.request_connection(t.id('bia'));
select is((select count(*)::int from t.told('bia') where event = 'news'), 1, 'a request tells the other person');
select t.login('bia'); select public.answer_connection(t.id('ana'), true); select t.hush();

-- Messages.
select public.send_message(t.x(1), public.thread_with(t.id('ana')), 'Segredo');
select is((select payload from t.told('ana') where event = 'message'),
  jsonb_build_object('threadId', public.thread_with(t.id('ana'))), 'a message tells only where it is, not what it says');
select is((select count(*)::int from t.told('caio')), 0, 'and tells nobody else');
select t.hush(); select t.root(); update public.thread_members set last_read_at = now() - interval '1 hour'; select t.hush();
select t.login('ana'); select public.mark_thread_read(public.thread_with(t.id('bia')));
select is((select count(*)::int from t.told('bia')), 1, 'opening it tells who wrote');
select t.hush(); select public.mark_thread_read(public.thread_with(t.id('bia')));
select is((select count(*)::int from t.told('bia')), 0, 'only once');
select public.tell_typing(public.thread_with(t.id('bia')));
select is((select payload ->> 'userId' from t.told('bia') where event = 'typing'), t.id('ana')::text, 'the other side sees who is writing');
select t.login('caio');
select throws_ok(format('select public.tell_typing(%L)', (select id from public.threads limit 1)), 'P0001', 'not_found', 'nobody outside writes in it');
select t.hush(); select public.send_message(t.x(2), public.thread_with(t.id('ana')), 'Oi');
select t.hush(); select public.tell_typing(public.thread_with(t.id('ana')));
select is((select count(*)::int from t.told('ana')), 0, 'a request does not show that somebody is typing');

-- Who may listen. The rule reads the topic of the connection.
select t.root(); select realtime.send('{}', 'news', 'user:' || t.id('ana'), true);
select t.login('ana'); select set_config('realtime.topic', 'user:' || t.id('ana'), true);
select isnt_empty($$select 1 from realtime.messages$$, 'listens to the own channel');
select t.login('caio');
select is_empty($$select 1 from realtime.messages$$, 'and never to the one of another');
select throws_ok($$insert into realtime.messages (topic, extension, event, private) values ('user:' || t.id('ana'), 'broadcast', 'x', true)$$,
  '42501', null, 'nor writes to it');

-- Routes. A straight line of 1 km to the north, a point every 50 m.
select t.login('ana');
select public.publish_activity(t.x(10), jsonb_build_object('sport', 'run', 'title', 'x', 'source', 'live', 'startedAt', now() - interval '40 minutes',
  'durationSec', 600, 'distanceKm', 1, 'visibility', 'public'));
select public.save_route(t.x(10), t.line());
select is(jsonb_array_length(public.get_activity(t.x(10)) -> 'route'), 21, 'the owner sees the whole route');
select t.login('bia');
select is(public.get_activity(t.x(10)) -> 'route', null, 'nobody else, before it is shared');
select throws_ok($$select public.set_route_shared(t.x(10), true)$$, 'P0001', 'not_allowed', 'nor shares it for her');
select throws_ok($$select public.save_route(t.x(10), t.line())$$, 'P0001', 'not_allowed', 'nor changes it');
select t.login('ana'); select public.set_route_shared(t.x(10), true); select t.login('bia');
select t.root();
create function t.nearest(route jsonb, lat double precision, lng double precision) returns double precision language sql as
  $$ select min(app.metres_between((p ->> 0)::double precision, (p ->> 1)::double precision, lat, lng)) from jsonb_array_elements(route) p $$;
select ok(coalesce(t.nearest((select shared_points from public.activity_routes where activity_id = t.x(10)), (t.line() -> e ->> 0)::double precision, (t.line() -> e ->> 1)::double precision), 999) >= 200,
  'shared, without 200 m at each end') from unnest(array[0, -1]) e;
-- The middle of what is hidden is not the door, and going out again from the same door tells nothing new.
select ok((select bool_and(app.metres_between(z.lat, z.lng, (t.line() -> 0 ->> 0)::double precision, (t.line() -> 0 ->> 1)::double precision) between 0 and 1200) from public.route_zones z), 'the circles are around the ends');
create temp table zones as select count(*) as n from public.route_zones;
select app.hide_places(t.id('ana'), t.line()) from generate_series(1, 20);
select is((select count(*) from public.route_zones), (select n from zones), 'twenty more routes from the same door make no other circle');
-- A home in the middle of the way. 9 km: the ends are far from it.
create function t.long() returns jsonb language sql immutable as $$
  select jsonb_agg(jsonb_build_array(-22.80 + n * 0.00045, -43.30, n * 15) order by n) from generate_series(0, 180) n $$;
create function t.home() returns double precision language sql immutable as $$ select -22.80 + 90 * 0.00045 $$;
create function t.seen(id uuid) returns double precision language sql security definer as $$
  select t.nearest(shared_points, t.home(), -43.30) from public.activity_routes where activity_id = id $$;
grant execute on all functions in schema t to authenticated;
select t.login('ana');
select public.publish_activity(t.x(n), jsonb_build_object('sport', 'run', 'title', 'x', 'source', 'live', 'startedAt', now() - make_interval(days => n),
  'durationSec', 2700, 'distanceKm', 9, 'visibility', 'public')) from generate_series(11, 13) n;
select public.save_route(t.x(11), t.long()); select public.set_route_shared(t.x(11), true);
select public.hide_here(t.home(), -43.30);
select ok(t.seen(t.x(11)) >= 200, 'a place that she hides leaves the routes that were already shared');
select public.save_route(t.x(12), t.long());
select ok(t.seen(t.x(12)) >= 200, 'and the next ones, also in the middle of the way');
select ok((select jsonb_array_length(shared_points) > 100 from public.activity_routes where activity_id = t.x(12)), 'the rest of the way stays');
select is(jsonb_array_length(public.get_activity(t.x(12)) -> 'route'), 181, 'and she sees all of it');
select t.root(); truncate zones; insert into zones select count(*) from public.route_zones; select t.login('ana');
select public.hide_here(t.home(), -43.30);
select t.root();
select is((select count(*) from public.route_zones), (select n from zones), 'to hide it again makes no other circle');
select t.login('bia');
select public.publish_activity(t.x(14), jsonb_build_object('sport', 'run', 'title', 'x', 'source', 'live', 'startedAt', now() - interval '1 day',
  'durationSec', 2700, 'distanceKm', 9, 'visibility', 'public'));
select public.save_route(t.x(14), t.long());
select ok(t.seen(t.x(14)) < 60, 'what one hides says nothing about the others');
-- The door that shows up later: the older route passed in front of it.
select public.publish_activity(t.x(15), jsonb_build_object('sport', 'run', 'title', 'x', 'source', 'live', 'startedAt', now() - interval '2 hours',
  'durationSec', 600, 'distanceKm', 2, 'visibility', 'public'));
select public.save_route(t.x(15), (select jsonb_agg(p order by n) from jsonb_array_elements(t.long()) with ordinality x (p, n) where n > 90));
select ok(t.seen(t.x(14)) >= 200, 'a workout that leaves from the door also closes the older ones');
select throws_ok($$select public.hide_here(91, 0)$$, 'P0001', 'invalid', 'a place is on Earth');
select throws_ok($$select public.hide_here('NaN', 0)$$, 'P0001', 'invalid', 'and is a number');
select throws_ok($$select public.hide_here(null, 0)$$, 'P0001', 'invalid', 'and is somewhere');
select t.root(); delete from public.activities where user_id = t.id('bia') and id in (t.x(14), t.x(15));
select t.login('bia');
select is_empty($$select 1 from public.activity_routes$$, 'the whole route is not in the table for others');
select throws_ok($$select 1 from public.route_zones$$, '42501', null, 'nor are the circles, for anybody');
select t.login('ana');
select throws_ok($$select public.publish_activity(t.x(70), jsonb_build_object('sport', 'run', 'title', 'x', 'startedAt', now() - interval '20 minutes', 'visibility', 'public'))$$, 'P0001', 'invalid', 'a workout needs a duration, or the search for an hour never ends');
select throws_ok($$select public.publish_activity(t.x(70), '{"sport":"run","title":"x","startedAt":"-infinity","durationSec":600,"visibility":"public"}')$$, 'P0001', 'invalid', 'and a real hour');
select t.login('bia');
select is_empty($$select 1 from public.activity_routes$$, 'and the table itself stays closed');
select t.login('ana');
select throws_ok($$select public.save_route(t.x(10), '[["a","b"],[1,2]]')$$, 'P0001', 'invalid', 'a route is made of numbers');

-- Out of every phone: the key that is still good for an hour is not listened to.
select t.root();
insert into auth.sessions (id, user_id, created_at, updated_at) values (t.x(80), t.id('ana'), now(), now());
create function t.with_session(who text, session uuid) returns void language plpgsql as $$ begin
  perform t.login(who);
  perform set_config('request.jwt.claims', (auth.jwt() || jsonb_build_object('session_id', session))::text, true);
end $$;
grant execute on function t.with_session to authenticated, anon;
select t.with_session('ana', t.x(80));
select lives_ok($$select public.my_xp()$$, 'a session that is open');
select lives_ok($$select public.feed('forYou')$$, 'reads too');
select t.root(); select t.with_session('bia', t.x(80));
select throws_ok($$select public.feed('forYou')$$, 'P0001', 'signed_out', 'the session of another person is not hers');
select t.root(); delete from auth.sessions where id = t.x(80);
select t.with_session('ana', t.x(80));
select throws_ok($$select public.feed('forYou')$$, 'P0001', 'signed_out', 'after leaving, it reads nothing');
select throws_ok($$select public.publish_post(t.x(81), '{"type":"photo","sport":"run","text":"x"}')$$, 'P0001', 'signed_out', 'nor writes');
select t.root(); select t.login('ana');

-- Who protects the account with a second factor: the password alone opens nothing.
select t.root();
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at)
values (t.x(82), t.id('ana'), 'app', 'totp', 'unverified', 'X', now(), now());
select t.login('ana');
select lives_ok($$select public.feed('forYou')$$, 'a factor that was started and not finished locks nobody out');
select isnt_empty($$select 1 from public.profiles$$, 'nor closes the tables');
select t.root(); update auth.mfa_factors set status = 'verified' where id = t.x(82); select t.login('ana');
select throws_ok($$select public.feed('forYou')$$, 'P0001', 'needs_code', 'only with the password, it reads nothing');
select throws_ok($$select public.publish_post(t.x(81), '{"type":"photo","sport":"run","text":"x"}')$$, 'P0001', 'needs_code', 'nor writes');
select throws_ok($$select app.before_request()$$, 'P0001', 'needs_code', 'the API refuses before looking at what was asked');
select is_empty($$select 1 from public.profiles$$, 'the tables are closed');
select is_empty($$select 1 from storage.objects$$, 'and the files');
select t.root();
select is_empty($$select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p')
  and (n.nspname = 'public' or (n.nspname, c.relname) in (('storage', 'objects'), ('realtime', 'messages')))
  and not exists (select from pg_policy p where p.polrelid = c.oid and p.polname = 'only a whole session' and not p.polpermissive and p.polcmd = '*')$$,
  'every table asks for a whole session, the ones to come too');
select is((select option_value from pg_roles r, pg_options_to_table(r.rolconfig) where rolname = 'authenticator' and option_name = 'pgrst.db_pre_request'), 'app.before_request', 'and the API');
select t.login('ana');
select set_config('request.jwt.claims', (auth.jwt() || '{"aal":"aal2"}')::text, true);
select lives_ok($$select public.feed('forYou')$$, 'with the code, everything opens');
select isnt_empty($$select 1 from public.profiles$$, 'the tables too');
select t.root(); delete from auth.mfa_factors where id = t.x(82);

-- The copy of the data asks for the password.
update auth.users set encrypted_password = extensions.crypt('senha-da-ana-1', extensions.gen_salt('bf', 4)) where id = t.id('ana');
select t.login('ana');
select is(public.export_data('errada') ->> 'error', 'invalid_credentials', 'the wrong password takes nothing');
select is(public.export_data() ->> 'error', 'invalid_credentials', 'nor no password');
select is(public.export_data('senha-da-ana-1') -> 'account' ->> 'email', 'ana@test.local', 'the right one does');
select public.export_data('x') from generate_series(1, 2);
select is(public.export_data('senha-da-ana-1') ->> 'error', 'rate_limited', 'after five tries not even the right one, so nobody guesses');
select t.root(); update auth.users set encrypted_password = '' where id = t.id('ana'); select t.login('bia');
select throws_ok($$select app.export_data()$$, '42501', null, 'the part that makes the copy is not for the app');
select t.login('ana');
select is(t.copy() -> 'account' ->> 'email', 'ana@test.local', 'the copy has the account');
select is(t.copy() ->> 'birth_date', '1995-05-05', 'and what only she can see');
select is((select count(*)::int from jsonb_array_elements(t.copy() -> 'messages') m where m ->> 'author_id' <> t.id('ana')::text), 0,
  'and nothing written by others in the conversations');
select t.login('visitor');
select throws_ok($$select public.export_data()$$, '42501', null, 'a visitor has no copy');

-- Leaving.
select t.login('ana');
select public.create_community(t.x(20), '{"name":"Com moderador","kind":"group","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"x","rules":[],"isPrivate":false}');
select public.create_community(t.x(21), '{"name":"Sozinha","kind":"group","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"x","rules":[],"isPrivate":false}');
select t.login('caio'); select public.set_member(t.x(20), true);
select t.login('edu'); select public.set_member(t.x(20), true);
select t.login('ana'); select public.set_moderator(t.x(20), t.id('edu'), true);
select t.root(); delete from auth.users where id = t.id('ana');
select is((select founder_id from public.communities where id = t.x(20)), t.id('edu'), 'the moderator takes over the community');
select is((select role::text from public.community_members where community_id = t.x(20) and user_id = t.id('edu')), 'founder', 'as its founder');
select is((select member_count from public.communities where id = t.x(20)), 2, 'and the count is right');
select is_empty($$select 1 from public.communities where id = t.x(21)$$, 'an empty one goes with her');
select is((select count(*)::int from public.profiles where id = t.id('ana')) + (select count(*)::int from public.posts where author_id = t.id('ana'))
  + (select count(*)::int from public.messages where author_id = t.id('ana')) + (select count(*)::int from public.activity_routes), 0, 'nothing of hers stays');
select * from finish();
rollback;
