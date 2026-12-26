begin;
\ir helpers/world.psql
select * from no_plan();
create function t.try(query text) returns text language plpgsql as $$
begin execute query; return 'ok'; exception when others then return sqlerrm; end $$;
create function t.ago(n int) returns date language sql stable as $$ select app.local_day(now()) - n $$;
-- Nights on the watch, `n` days ago back to `oldest`.
create function t.nights(oldest int, newest int, hrv int, rest int) returns jsonb language sql stable as $$
  select jsonb_agg(jsonb_build_object('day', t.ago(n), 'hrv', hrv + n % 3, 'restingHr', rest + n % 2, 'sleepHours', 7.5)) from generate_series(newest, oldest) n $$;
create function t.today() returns jsonb language sql stable as $$ select public.health_history(1) -> 0 $$;
grant execute on all functions in schema t to authenticated;

-- The phone.
select t.login('ana');
select is(t.try(format('select public.save_health(%L, %L, %L)', 'apple_health', t.ago(3), '[]')), 'not_allowed', 'nothing enters before the yes');
select is(t.try($$select public.connect_health('whoop', '1')$$), 'not_allowed', 'a maker connects through the server');
select public.connect_health('apple_health', '2026-12');
select ok(public.has_consent('devices') and not public.has_consent('health'), 'a yes for the watch, and not for the coach');
select is(public.my_devices() -> 0 ->> 'id', 'apple_health', 'connected');
select is(public.health_history(90), '[]'::jsonb, 'no number before the first reading');

select public.save_health('apple_health', t.ago(6), t.nights(6, 1, 60, 50));
select is(jsonb_array_length(public.health_history(90)), 6, 'the days are there');
select ok(not public.health_history(90) @? '$[*].recovery', 'six nights are not enough to say what is usual');
select public.save_health('apple_health', t.ago(20), t.nights(20, 1, 60, 50) || jsonb_build_object('day', t.ago(0), 'hrv', 61, 'restingHr', 50));
select ok((t.today() ->> 'recovery')::int between 67 and 85 and (t.today() ->> 'isEstimated')::boolean, 'a night like the others is a good day, and says it is an estimate');
select public.save_health('apple_health', t.ago(0), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'hrv', 35, 'restingHr', 60)));
select ok((t.today() ->> 'recovery')::int <= 33, 'far from the usual is a bad day');
select is(jsonb_array_length(public.health_history(90)), 21, 'and the others stay');
select public.save_health('apple_health', t.ago(0), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'sleepHours', 6, 'recovery', 99, 'strain', 20)));
select ok(not t.today() ? 'recovery' and not t.today() ? 'strain', 'a phone does not send a score');
select public.save_health('apple_health', t.ago(0), '[]');
select is(t.today(), null, 'what was erased on the phone goes away here');

select is(t.try(format('select public.save_health(%L, %L, %L)', 'apple_health', t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'hrv', 9000)))), 'invalid', 'an impossible number');
select is(t.try(format('select public.save_health(%L, %L, %L)', 'apple_health', t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(5))))), 'invalid', 'a day out of what was read');
select is(t.try(format('select public.save_health(%L, %L, %L)', 'apple_health', t.ago(1), '{"a":1}')), 'invalid', 'not a list');
select is(t.try(format('select public.save_health(%L, %L, %L)', 'apple_health', t.ago(1), jsonb_build_array(jsonb_build_object('day', 'x')))), 'invalid', 'not a day');
select is(t.try(format('select public.save_health(%L, %L, %L)', 'apple_health', t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(0)), jsonb_build_object('day', t.ago(0))))), 'invalid', 'the same day twice');
select is(t.try(format('select public.save_health(%L, %L, %L)', 'whoop', t.ago(1), '[]')), 'not_allowed', 'nobody writes as a maker');
select ok(t.try('select * from health.health_days') like 'permission denied%', 'nobody reads the table');
select ok(t.try(format('select public.health_arrived(%L, %L, now(), %L, %L)', t.id('ana'), 'apple_health', t.ago(1), '[]')) like 'permission denied%', 'nor writes for someone else');
select ok(t.try('select public.health_claim()') like 'permission denied%', 'nor takes the keys');
select ok(t.try('select public.health_revocations()') like 'permission denied%', 'not even the old ones');
select ok(t.try(format('select public.health_link(%L, %L, %L, %L, %L)', t.id('bia'), 'whoop', 's', 'https://evil', '1')) like 'permission denied%', 'nor begins a connection by hand');
select t.login('bia');
select is(public.health_history(90), '[]'::jsonb, 'the numbers of ana are only hers');

-- A maker.
select t.root();
select public.health_link(t.id('ana'), 'whoop', 'secret', 'https://zella.test', '2026-12');
select is(public.health_link_back('secret'), 'https://zella.test', 'the way back');
select is(public.health_link_take(t.id('bia'), 'secret'), null, 'a link of ana is worth nothing to bia');
select is(public.health_link_take(t.id('ana'), 'secret') ->> 'device', 'whoop', 'it is to ana');
select is(public.health_link_take(t.id('ana'), 'secret'), null, 'and only once');
select public.health_link(t.id('ana'), 'whoop', 'late', 'https://zella.test', '1');
update health.device_links set expires_at = now() - interval '1 second';
select is(public.health_link_take(t.id('ana'), 'late'), null, 'late is late');

select public.health_keep(t.id('ana'), 'whoop', 'QUJD', 'REVG', now() + interval '1 hour', '2026-12');
select is(jsonb_array_length(public.health_claim()), 0, 'who connected is reading: no one else takes it');
create function t.claim() returns timestamptz language sql as $$ select claimed_until from health.device_connections where user_id = t.id('ana') and device = 'whoop' $$;
create temp table old as select t.claim() as claim;
select is(jsonb_array_length(public.health_claim(t.id('ana'), 'whoop')), 1, 'the one that asked does');
select public.health_arrived(t.id('ana'), 'whoop', (select claim from old), t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'recovery', 9)));
select public.health_broken(t.id('ana'), 'whoop', (select claim from old));
select is((select count(*)::int from health.health_days where source = 'whoop'), 0, 'what an old run brings counts for nothing');
select ok(not is_broken, 'nor does it break the connection') from health.device_connections where device = 'whoop';
select public.health_arrived(t.id('ana'), 'whoop', t.claim(), t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'recovery', 41, 'hrv', 80, 'restingHr', 45, 'strain', 12.4, 'sleepQuality', 88)));
select t.login('ana');
select is(t.today() ->> 'recovery', '41', 'the score of the maker is the one that counts');
select is(t.today() ->> 'isEstimated', 'false', 'and it is no estimate');
select public.save_health('apple_health', t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'hrv', 61, 'restingHr', 50, 'sleepHours', 7.25), jsonb_build_object('day', t.ago(1), 'hrv', 61)));
select is(t.today() ->> 'hrv', '80', 'one day, one number');
select is(t.today() ->> 'sleepHours', '7.25', 'what one does not have, the other fills');
select ok(not public.health_history(2) -> 0 ? 'hrv', 'two ways of measuring variability never mix');

select t.root();
update health.device_connections set next_sync_at = now() - interval '1 second', claimed_until = null;
select is(public.health_claim() -> 0 ->> 'access', 'QUJD', 'its time comes');
select is(jsonb_array_length(public.health_claim()), 0, 'once');
select is(next_sync_at, now() + interval '10 minutes', 'a failure is tried again soon') from health.device_connections where device = 'whoop';
select public.health_broken(t.id('ana'), 'whoop', t.claim());
select ok(is_broken, 'the maker said no') from health.device_connections where device = 'whoop';
update health.device_connections set next_sync_at = now() - interval '1 second';
select is(jsonb_array_length(public.health_claim()), 0, 'a key that is no longer good waits for the person');
select public.health_keep(t.id('ana'), 'whoop', 'R0hJ', 'SktM', now(), '2026-12');
select ok(not is_broken, 'who connects again fixes it') from health.device_connections where device = 'whoop';

-- Going away.
select t.login('ana');
select public.disconnect_health('whoop');
select ok(not public.health_history(1) -> 0 ? 'strain', 'what came from it is gone');
select ok(public.has_consent('devices'), 'the yes stays while there is another');
select t.root();
select public.health_keep(t.id('ana'), 'whoop', 'TU5P', null, now(), null, now());
select is((select count(*)::int from health.device_tokens), 0, 'a refresh that arrives late does not connect again');
select is(jsonb_array_length(public.health_revocations()), 2, 'both keys go back to the maker');
select is(jsonb_array_length(public.health_revocations()), 0, 'one try at a time');
select public.health_revocations(array(select id from health.revocations limit 1));
select is((select count(*)::int from health.revocations), 1, 'done is done');
update health.revocations set tries = 3;
select public.health_revocations('{}', array(select id from health.revocations));
select is((select count(*)::int from health.revocations), 0, 'three tries and it is let go');
select t.login('ana');
select public.disconnect_health('apple_health');
select ok(not public.has_consent('devices'), 'the last one takes the yes along');
select is(public.health_history(90), '[]'::jsonb, 'and nothing is left');

-- The yes taken back by itself erases everything too.
select public.connect_health('apple_health', '1');
select public.save_health('apple_health', t.ago(1), jsonb_build_array(jsonb_build_object('day', t.ago(0), 'hrv', 61)));
select public.set_consent('devices', '1', false);
select is(public.health_history(90), '[]'::jsonb, 'no yes, no days');
select is(public.my_devices(), '[]'::jsonb, 'nor devices');
select public.connect_health('apple_health', '1');
select public.set_consent('health', '1', false);
select ok(not public.has_consent('devices'), 'the one of the coach takes it along');

-- An account that goes.
select t.root();
select public.health_keep(t.id('bia'), 'oura', 'UFFS', null, now(), '1');
delete from auth.users where id = t.id('bia');
select is((select count(*)::int from health.revocations where device = 'oura'), 1, 'its key goes back too');
select * from finish();
rollback;
