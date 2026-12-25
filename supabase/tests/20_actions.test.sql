-- What the functions do, and what they refuse.
begin;
\ir helpers/world.psql
select no_plan();

create function t.xp(who text) returns int language sql stable security definer as $$ select xp from public.profiles where id = t.id(who) $$;
create function t.run(n int, started timestamptz, extra jsonb default '{}') returns jsonb language sql as $$
  select public.publish_activity(t.x(n), jsonb_build_object('sport', 'run', 'title', 'Corrida', 'startedAt', started,
    'durationSec', 1800, 'distanceKm', 5, 'visibility', 'public') || extra) $$;
create function t.day(ago int, hour int default 7) returns timestamptz language sql stable as $$
  select ((app.local_day(now()) - ago) + make_time(hour, 0, 0)) at time zone 'America/Sao_Paulo' $$;
-- Skips the limit of tries, which is per hour.
create function t.forget_limits() returns void language sql security definer as $$ delete from public.rate_limits $$;
grant execute on all functions in schema t to authenticated;

/* ---------- Workouts, XP and points ---------- */

select t.login('ana');
select is(t.run(1, t.day(2)) ->> 'activity_id', t.x(1)::text, 'publishes a workout');
select is(t.xp('ana'), 40, 'a workout is worth 40 XP');
select is(t.run(1, t.day(2)) ->> 'activity_id', t.x(1)::text, 'the same id again gives the same answer');
select is(t.xp('ana'), 40, 'and does not pay twice');
select is((select count(*)::int from public.posts where author_id = t.id('ana')), 1, 'nor posts twice');
select t.run(2, t.day(3)); select t.run(3, t.day(4));
select is(t.xp('ana'), 80, 'only two workouts a day give XP');
select public.delete_activity(t.x(1));
select is(t.xp('ana'), 40, 'erasing the workout takes the XP back');
select is((select count(*)::int from public.posts where activity_id = t.x(1)), 0, 'and its post');
select is((select coalesce(sum(seconds), 0)::int from public.daily_points), 3600, 'and its points');
select throws_ok($$select public.delete_activity(t.x(1))$$, 'P0001', 'not_found', 'there is nothing to erase twice');
select t.login('bia');
select throws_ok($$select public.delete_activity(t.x(2))$$, 'P0001', 'not_found', 'nobody erases the workout of another');
select throws_ok($$select t.run(2, t.day(5))$$, 'P0001', 'not_allowed', 'nor takes its id');
select throws_ok($$select t.run(20, t.day(1), '{"distanceKm":40}')$$, 'P0001', 'implausible', '80 km/h is not running');
select throws_ok($$select t.run(20, now() + interval '2 hours')$$, 'P0001', 'implausible', 'a workout from the future');
select throws_ok($$select t.run(20, now() - interval '2 years')$$, 'P0001', 'implausible', 'a workout from years ago');
select throws_ok($$select t.run(20, t.day(1), '{"durationSec":0}')$$, null, null, 'a workout without time');
select t.run(21, t.day(1), '{"source":"watch"}');
select is((select source::text from public.activities where id = t.x(21)), 'manual', 'the app cannot say it came from a watch');
select t.run(22, t.day(1) + interval '10 minutes');
select is((select started_at from public.activities where id = t.x(22)), t.day(1) - interval '30 minutes', 'typed by hand, it moves out of the way');
select throws_ok($$select t.run(23, t.day(1) + interval '5 minutes', '{"source":"live"}')$$, 'P0001', 'overlap', 'recorded live, two at once are refused');
select t.run(24, now() - interval '1 hour', '{"durationSec":300,"distanceKm":1}');
select is(t.xp('bia'), 80, 'five minutes are worth no XP');
select throws_ok($$select t.run(25, t.day(6), '{"photos":["storage:posts/00000000-0000-4000-8000-00000000000a/a.jpg"]}')$$, '23514', null, 'nobody posts the file of another');
select throws_ok($$select t.run(25, t.day(6), '{"photos":["https://evil.test/a.jpg"]}')$$, '23514', null, 'nor an outside address');

-- Streak: 25 XP for a whole week, in the calendar of Brazil.
select t.root();
insert into public.activities (user_id, sport, title, started_at, ended_at, duration_sec, created_at)
select t.id('caio'), 'yoga', 'Yoga', t.day(n, 23), t.day(n, 23) + interval '1 minute', 60, t.day(n, 23) from generate_series(1, 6) n;
select is(app.streak(t.id('caio')), 6, 'six days until yesterday, late at night: today is still open');
select t.login('caio');
select t.run(30, now() - interval '31 minutes');
select t.root();
select ok(app.streak(t.id('caio')) >= 6, 'the streak goes on');
select app.settle_streak(t.id('caio')); select app.settle_streak(t.id('caio'));
select is((select coalesce(sum(amount), 0)::int from public.xp_entries where user_id = t.id('caio') and reason = 'streak'),
  case when app.streak(t.id('caio')) >= 7 then 25 else 0 end, 'a week in a row pays once');

-- Records and medals.
select t.login('fefe');
select t.run(40, t.day(9), '{"durationSec":3600,"distanceKm":10}');
select is((select value::int from public.personal_records where user_id = t.id('fefe') and label = '10 km'), 3600, 'the first 10 km are a mark');
select is((select record_label from public.activities where id = t.x(40)), null, 'but not a broken record');
select t.run(41, t.day(8), '{"durationSec":3000,"distanceKm":10}');
select is((select record_label from public.activities where id = t.x(41)), '10 km', 'the faster one is');
select is((select array_agg(medal_id order by medal_id) from public.user_medals where user_id = t.id('fefe')), '{m_10k,m_first}', 'medals come from what was done');
select public.delete_activity(t.x(41));
select is((select value::int from public.personal_records where user_id = t.id('fefe') and label = '10 km'), 3600, 'erased, the old mark is back');

/* ---------- Communities, ranking and challenges ---------- */

select t.login('ana');
select public.create_community(t.x(100), '{"name":"Aberta","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"Todos","isPrivate":false}');
select public.create_community(t.x(100), '{"name":"Aberta","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"Todos","isPrivate":false}');
select is(t.xp('ana'), 60, 'a community is worth 20 XP, once');
select throws_ok($$select public.set_member(t.x(100), false)$$, 'P0001', 'not_allowed', 'the founder does not leave');
select t.login('edu');
select public.set_member(t.x(100), true); select public.set_member(t.x(100), true);
select is((select member_count from public.communities where id = t.x(100)), 2, 'joining twice counts once');
select ok(exists (select from public.thread_members where user_id = t.id('edu')), 'and opens the conversation of the group');
select throws_ok($$select public.update_community(t.x(100), '{"name":"Minha"}')$$, 'P0001', 'not_allowed', 'a member does not edit');
select throws_ok($$select public.set_moderator(t.x(100), t.id('edu'), true)$$, 'P0001', 'not_allowed', 'nor promotes themselves');
select throws_ok($$select public.answer_member(t.x(100), t.id('ana'), false)$$, 'P0001', 'not_allowed', 'nor expels the founder');
select t.root();
update public.community_members set joined_at = now() - interval '20 days' where community_id = t.x(100);
select is((select points from app.city_ranking('rj') where community_id = t.x(100)), 1, 'two workouts of half an hour are one point');
select is((select round(points_per_member, 2) from app.city_ranking('rj') where community_id = t.x(100)), 0.20, 'divided by at least five people');
select t.login('ana');
select public.create_challenge(t.x(101), jsonb_build_object('communityId', t.x(100), 'title', 'Dez km', 'sport', 'run',
  'unit', 'km', 'goal', 10, 'startsAt', t.day(5), 'endsAt', now() + interval '20 days'));
select t.root();
update public.challenges set created_at = t.day(5) where id = t.x(101);
select t.login('edu');
select throws_ok($$select public.create_challenge(t.x(102), jsonb_build_object('communityId', t.x(100)))$$, 'P0001', 'not_allowed', 'only the founder creates a challenge');
select is(public.set_challenge_joined(t.x(101), true), false, 'joining with nothing done');
select t.run(50, t.day(1, 6)); select t.forget_limits();
select is(t.run(51, now() - interval '40 minutes') -> 'completed', jsonb_build_array(t.x(101)), 'the workout that reaches the goal says so');
select is(t.xp('edu'), 280, 'two workouts and the challenge');
select public.delete_activity(t.x(51));
select is(t.xp('edu'), 40, 'without the workout, the challenge is not done');
select public.set_member(t.x(100), false);
select is((select count(*)::int from public.challenge_participants where user_id = t.id('edu')), 0, 'who leaves the community leaves its challenges');

/* ---------- Events ---------- */

select t.login('ana');
select throws_ok($$select public.create_event(t.x(200), jsonb_build_object('communityId', t.x(100), 'name', 'Pago', 'sport', 'run',
  'neighborhood', 'Leblon', 'venue', 'Posto', 'startsAt', now() + interval '1 day', 'description', 'x', 'capacity', 2, 'price', 50))$$,
  'P0001', 'payments_off', 'no paid event before the payments');
select public.create_event(t.x(200), jsonb_build_object('communityId', t.x(100), 'name', 'Corrida', 'sport', 'run', 'level', 'all',
  'neighborhood', 'Leblon', 'venue', 'Posto 12', 'lat', -22.987, 'lng', -43.222, 'startsAt', now() + interval '1 hour',
  'description', 'Venha', 'capacity', 2, 'price', 0));
select t.login('bia');
select throws_ok($$select public.create_event(t.x(201), jsonb_build_object('communityId', t.x(100), 'startsAt', now()))$$, 'P0001', 'not_allowed', 'only the founder creates an event');
select public.set_going(t.x(200), true); select public.set_going(t.x(200), true);
select is((select going_count from public.events where id = t.x(200)), 2, 'going twice takes one seat');
select t.login('caio');
select throws_ok($$select public.set_going(t.x(200), true)$$, 'P0001', 'sold_out', 'no more seats than the capacity');
select throws_ok($$select public.checkin_code(t.x(200))$$, 'P0001', 'not_allowed', 'only who runs the event sees the code');
select t.login('ana');
select t.root(); create table t.code (code jsonb); grant all on t.code to authenticated; select t.login('ana'); insert into t.code select public.checkin_code(t.x(200));
select t.login('bia');
select is(public.check_in(t.x(200), 'nope') ->> 'error', 'invalid_code', 'a made up code');
select is(public.check_in(t.x(200), (select code ->> 'token' from t.code), -22.95, -43.18, 20) ->> 'error', 'too_far', 'the right code, kilometres away');
select is(public.check_in(t.x(200), null, -22.987, -43.222, 10) ->> 'error', 'needs_code', 'a position alone proves nothing');
select is(public.check_in(t.x(200), (select code ->> 'token' from t.code)) ->> 'isNew', 'true', 'the code of the organizer');
select is(t.xp('bia'), 140, 'is worth 60 XP');
select is(public.check_in(t.x(200), (select code ->> 'token' from t.code)) ->> 'isNew', 'false', 'the second one');
select is(t.xp('bia'), 140, 'is worth nothing');
select is((select checkins from public.daily_points where checkins > 0), 1, 'one check-in in the points');
select throws_ok($$select public.set_going(t.x(200), false)$$, 'P0001', 'not_allowed', 'who was there was there');
select public.share_checkin(t.x(200)); select public.share_checkin(t.x(200));
select is((select count(*)::int from public.posts where type = 'checkin'), 1, 'shared once');
select t.root();
select ok(app.checkin_token(t.x(200), 100) <> app.checkin_token(t.x(200), 101), 'the code changes');
select ok(app.checkin_token(t.x(200), 100) <> app.checkin_token(t.x(100), 100), 'and belongs to one event');
update public.events set capacity = 10 where id = t.x(200);
select t.login('caio');
select is(public.check_in(t.x(200), t.x(200) || '.') ->> 'error', 'invalid_code', 'an empty code');
select t.root();
create table t.old as select t.x(200) || '.' || app.checkin_token(t.x(200), floor(extract(epoch from clock_timestamp()) / 30)::bigint - 2) as code;
grant select on t.old to authenticated;
select t.login('caio');
select is(public.check_in(t.x(200), (select code from t.old)) ->> 'error', 'invalid_code', 'a picture of the code, a minute later');
select is(public.check_in(t.x(200), (select code ->> 'digits' from t.code), -22.9871, -43.2221, 15) ->> 'isNew', 'true', 'the six digits and the place');
select is((select location_ok from public.event_checkins where user_id = t.id('caio')), true, 'only the verdict is kept');
select is(public.check_in(t.x(200), 'x') ->> 'error', null, 'already in');
select t.login('fefe');
select public.check_in(t.x(200), 'bad' || n) from generate_series(1, 10) n;
select is(public.check_in(t.x(200), 'bad') ->> 'error', 'rate_limited', 'nobody guesses the digits');
select t.login('ana');
select public.create_event(t.x(202), jsonb_build_object('communityId', t.x(100), 'name', 'Amanhã', 'sport', 'run', 'level', 'all',
  'neighborhood', 'Leblon', 'venue', 'Posto 12', 'startsAt', now() + interval '1 day', 'description', 'x', 'capacity', 5, 'price', 0));
select throws_ok($$select public.check_in(t.x(202), 'x')$$, 'P0001', 'not_open', 'no check-in the day before');
select t.login('bia'); select public.set_going(t.x(202), true);
select throws_ok($$select public.cancel_event(t.x(202))$$, 'P0001', 'not_allowed', 'only who runs it cancels');
select t.login('ana'); select public.cancel_event(t.x(202));
select t.login('bia');
select is((select text from public.notifications where group_key like 'cancelled%'), 'Amanhã foi cancelado', 'who was going is told');

/* ---------- Feed, notifications and conversations ---------- */

select t.login('ana');
select public.publish_post(t.x(300), '{"type":"photo","sport":"run","text":"  Bom dia  "}');
select public.publish_post(t.x(300), '{"type":"photo","sport":"run","text":"De novo"}');
select is((select text from public.posts where id = t.x(300)), 'Bom dia', 'a double tap posts once');
select throws_ok($$select public.publish_post(t.x(301), '{"type":"checkin","sport":"run"}')$$, 'P0001', 'invalid', 'a check-in is not typed');
select throws_ok($$select public.publish_post(t.x(301), jsonb_build_object('type', 'achievement', 'sport', 'run', 'title', 'x', 'challengeId', t.x(101)))$$, 'P0001', 'not_allowed', 'nor a challenge not done');
select t.login('bia'); select public.set_kudos(t.x(300), true, '🔥'); select public.set_kudos(t.x(300), true, '💪');
select t.login('caio'); select public.set_kudos(t.x(300), true);
select t.login('edu'); select public.set_kudos(t.x(300), true);
select is((select kudos_count from public.posts where id = t.x(300)), 3, 'one kudos for each person');
select t.login('ana');
select is((select text from public.notifications where kind = 'kudos'), 'e mais 2 pessoas deram kudos na sua publicação', 'three people, one notification');
select public.set_kudos(t.x(300), true);
select is((select count(*)::int from public.notifications where kind = 'kudos'), 1, 'never about oneself');
select t.login('edu'); select public.set_kudos(t.x(300), false);
select is((select kudos_count from public.posts where id = t.x(300)), 3, 'taking it back');
select public.add_comment(t.x(310), t.x(300), 'Boa!');
select throws_ok($$select public.edit_post(t.x(300), 'x')$$, 'P0001', 'not_found', 'nobody edits the post of another');
select throws_ok($$select public.delete_post(t.x(300))$$, 'P0001', 'not_found', 'nor erases it');
select t.login('ana');
select throws_ok($$select public.edit_comment(t.x(310), 'x')$$, 'P0001', 'not_found', 'the author of the post does not edit a comment');
select public.delete_comment(t.x(310));
select is((select comment_count from public.posts where id = t.x(300)), 0, 'but may take it down');
select public.set_prefs(silenced => '{kudos}');
select public.publish_post(t.x(302), '{"type":"photo","sport":"run","text":"Oi"}');
select t.login('bia'); select public.set_kudos(t.x(302), true);
select t.login('ana');
select is((select count(*)::int from public.notifications where group_key = 'kudos:' || t.x(302)), 0, 'a silenced kind says nothing');

select t.login('caio');
select is(public.thread_with(t.id('ana')), public.thread_with(t.id('ana')), 'two people have one conversation');
select public.send_message(t.x(400), public.thread_with(t.id('ana')), 'Oi');
select public.send_message(t.x(400), public.thread_with(t.id('ana')), 'Oi');
select public.send_message(t.x(401), public.thread_with(t.id('ana')), 'Tudo bem?');
select public.send_message(t.x(402), public.thread_with(t.id('ana')), 'Olá?');
select is((select count(*)::int from public.messages), 3, 'the same message goes once');
select throws_ok($$select public.send_message(t.x(403), public.thread_with(t.id('ana')), 'Responde!')$$, 'P0001', 'rate_limited', 'three before being accepted');
select t.login('ana');
select is((select state::text from public.thread_members where user_id = t.id('ana') and thread_id = public.thread_with(t.id('caio'))), 'pending', 'it arrives as a request');
select public.send_message(t.x(404), public.thread_with(t.id('caio')), 'Oi!');
select t.login('caio');
select lives_ok($$select public.send_message(t.x(403), public.thread_with(t.id('ana')), 'Boa')$$, 'answered, the conversation is open');
select t.login('edu');
select throws_ok($$select public.send_message(t.x(405), (select thread_id from public.messages limit 1), 'x')$$, 'P0001', 'not_found', 'nobody writes in the conversation of others');
select t.login('bia');
select throws_ok(format('select public.send_message(t.x(406), %L, %L)', (select id from public.threads limit 1), 'x'), 'P0001', 'not_found', 'not even without knowing it exists');

-- Reports: three hide it until somebody looks.
select public.report('post', t.x(302), 'spam');
select t.login('caio'); select public.report('post', t.x(302), 'spam'); select public.report('post', t.x(302), 'spam');
select ok(exists (select from public.posts where id = t.x(302)), 'the same person counts once');
select t.login('edu'); select public.report('post', t.x(302), 'spam');
select ok(not exists (select from public.posts where id = t.x(302)), 'three people hide it');
select t.login('ana');
select ok(exists (select from public.posts where id = t.x(302)), 'the author still sees it');
select throws_ok($$select public.report('post', t.x(300), 'spam')$$, 'P0001', 'not_allowed', 'nobody reports themselves');

/* ---------- Account ---------- */

select t.root();
select is(app.before_user_created(jsonb_build_object('user', jsonb_build_object('email', 'Kid@test.local', 'user_metadata',
  jsonb_build_object('birth_date', (now() - interval '17 years')::date)))) -> 'error' ->> 'message', 'underage', 'under 18: no account');
select is(app.before_user_created('{"user":{"email":"kid@test.local ","user_metadata":{"birth_date":"1990-01-01"}}}') -> 'error' ->> 'message',
  'underage', 'another date does not help');
select is(app.before_user_created('{"user":{"email":"b@test.local","user_metadata":{"birth_date":"2001-02-31"}}}') -> 'error' ->> 'message', 'birth_date', 'a date that does not exist');
select is(app.before_user_created('{"user":{"email":"c@test.local","user_metadata":{"birth_date":"1990-01-01"}}}'), '{}', 'an adult comes in');
select throws_ok($$insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'd@test.local', '{"birth_date":"2020-01-01"}')$$,
  'P0001', 'underage', 'even with the hook turned off');
insert into auth.users (id, email, raw_user_meta_data) values (t.x(900), 'google@test.local', '{"full_name":"Gil"}');
insert into t.people values ('gil', t.x(900));
select t.login('gil');
select throws_ok('select public.complete_onboarding()', 'P0001', 'incomplete', 'an incomplete profile does not finish');
select throws_ok($$select t.run(901, t.day(1))$$, 'P0001', 'not_allowed', 'nor publishes');
select public.set_birth_date((now() - interval '15 years')::date);
select throws_ok($$select public.set_birth_date('1990-01-01')$$, 'P0001', 'not_allowed', 'the date is told once');
select throws_ok('select public.complete_onboarding()', 'P0001', 'incomplete', 'and closes the door');

select t.root();
update public.profiles set status = 'suspended', suspended_until = now() + interval '1 day' where id = t.id('fefe');
select t.login('fefe');
select throws_ok($$select public.publish_post(t.x(950), '{"type":"photo","sport":"run","text":"x"}')$$, 'P0001', 'not_allowed', 'a suspended person does not publish');
select is(t.id('fefe') in (select id from public.profiles), true, 'but opens the app');
select t.login('ana');
select is(t.id('fefe') in (select id from public.profiles), false, 'and is not seen');

-- Consent to health data: taking it back erases the data.
select public.set_consent('health', '1', true);
select t.root();
insert into health.device_connections (user_id, device) values (t.id('ana'), 'garmin');
insert into health.health_days (user_id, day, source, recovery) values (t.id('ana'), current_date, 'garmin', 70);
select t.login('ana'); select public.set_consent('health', '1', false);
select t.root();
select is((select count(*)::int from health.health_days) + (select count(*)::int from health.device_connections), 0, 'no consent, no data');

-- The jobs run without error and give the suspended person back.
update public.profiles set suspended_until = now() - interval '1 minute' where id = t.id('fefe');
select lives_ok('select app.clean_up(), app.save_ranking()', 'the scheduled jobs');
select is((select status::text from public.profiles where id = t.id('fefe')), 'active', 'the suspension ends by itself');

-- Deleting the account leaves nothing behind, in any table with a person in it.
delete from auth.users where id = t.id('ana');
create function t.left_of(person uuid) returns table (place text, total bigint) language plpgsql as $$
declare c record; begin
  for c in select n.nspname, r.relname, a.attname from pg_constraint k
    join pg_class r on r.oid = k.conrelid join pg_namespace n on n.oid = r.relnamespace
    join pg_attribute a on a.attrelid = r.oid and a.attnum = k.conkey[1]
    where k.contype = 'f' and k.confrelid = 'public.profiles'::regclass and n.nspname in ('public', 'health', 'app')
  loop
    return query execute format('select %L, count(*) from %I.%I where %I = $1 having count(*) > 0',
      c.relname || '.' || c.attname, c.nspname, c.relname, c.attname) using person;
  end loop;
end $$;
select is_empty($$select * from t.left_of(t.id('ana'))$$, 'no row of who left');
select is((select founder_id from public.communities where id = t.x(100)), null, 'the community stays without a founder for now');
select is((select member_count from public.communities where id = t.x(100)), 0, 'and the counters follow');

select * from finish();
rollback;
