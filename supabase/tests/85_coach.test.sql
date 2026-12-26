begin;
\ir helpers/world.psql
select * from no_plan();

create function t.say(who text, change jsonb) returns uuid language plpgsql as $$
declare made uuid;
begin
  insert into public.coach_messages (user_id, is_mine, text, change, state, source, created_at, basis)
  values (t.id(who), false, 'Sugiro isto.', change, case when change is not null then 'pending' end, 'model', clock_timestamp(), app.plan_basis(t.id(who)))
  returning id into made;
  return made;
end $$;
create function t.day(ahead int) returns date language sql security definer as $$ select app.local_day(now()) + ahead $$;
create function t.change(ahead int, workout jsonb) returns jsonb language sql as $$
  select jsonb_build_object('days', jsonb_build_array(jsonb_build_object('date', t.day(ahead) || 'T12:00:00.000Z', 'before', null, 'after', workout)),
    'load', jsonb_build_object('before', 10, 'after', 9)) $$;
create function t.status(message uuid) returns text language sql as $$
  select m ->> 'status' from jsonb_array_elements(public.coach_messages()) m where m ->> 'id' = message::text $$;
create function t.try(query text) returns text language plpgsql as $$
begin execute query; return 'ok'; exception when others then return sqlerrm; end $$;

grant execute on all functions in schema t to authenticated;

-- Who may ask.
select t.login('ana');
select is(t.try($$select public.coach_ask('oi')$$), 'not_allowed', 'without Pro there is no coach');
select t.root();
insert into public.entitlements (user_id, provider, external_id, status, is_active, plan, current_period_end)
values (t.id('ana'), 'stripe', 'sub_a', 'active', true, 'monthly', now() + interval '20 days'),
  (t.id('bia'), 'stripe', 'sub_b', 'active', true, 'monthly', now() + interval '20 days');
select t.login('ana');
select is(t.try($$select public.coach_ask('oi')$$), 'consent', 'without consent it reads nothing');
select is(public.has_consent('health'), false, 'there is no consent before the person says so');
select public.set_consent('health', '1', true);
select is(t.try($$select public.coach_ask('   ')$$), 'invalid', 'nothing is not a question');
select is(t.try($$select public.coach_ask(repeat('a', 1001))$$), 'invalid', 'an endless question is refused');

-- What the model may know.
select t.root();
insert into public.plan_days (user_id, day, is_done) values (t.id('ana'), t.day(-1), true);
select t.login('ana');
create temp table asked as select public.coach_ask('Troque amanhã') as a;
select is((select a ->> 'isOverBudget' from asked), 'false', 'there is money left');
select ok((select a::text !~* 'ana|@|teste|leblon|1995' from asked), 'no name, e-mail, neighborhood or age goes out');
select ok((select a -> 'facts' -> 'days' -> t.day(-1)::text ->> 'isDone' = 'true' from asked), 'the plan goes along');
select ok((select a -> 'facts' ->> 'now' !~ 'Z|\+' from asked), 'times are the ones of Brazil, without a zone');
select is((select jsonb_array_length(a -> 'history') from asked), 0, 'the first question has no history');

-- Only the server answers.
select is(t.try($$select public.coach_answer(t.id('ana'), gen_random_uuid(), 'x', null, 'model', null)$$),
  'permission denied for function coach_answer', 'nobody writes an answer');
select ok(t.try($$insert into public.coach_messages (user_id, is_mine, text) values (t.id('ana'), false, 'x')$$) like 'permission denied%', 'nor straight in the table');
select ok(t.try($$select app.coach_facts(t.id('bia'))$$) like 'permission denied%', 'nobody reads the data of others through the coach');
select t.root();
select app.coach_answer(t.id('ana'), (select (a ->> 'id')::uuid from asked), 'Sugiro bike.', null, 'model',
  '{"model": "m", "calls": 1, "input": 1000, "output": 1000, "cacheRead": 0, "cacheWrite": 0}');
select is((select micros from app.coach_usage where user_id = t.id('ana')), 600::bigint, 'the cost is written: 1000 in and 1000 out');
select app.coach_answer(t.id('ana'), gen_random_uuid(), 'Tarde demais', null, 'model', null);
select is((select count(*) from public.coach_messages where text = 'Tarde demais'), 0::bigint, 'an erased conversation does not come back');

-- Limits.
select t.login('ana');
select count(t.try($$select public.coach_ask('oi')$$)) from generate_series(1, 6);
select is(t.try($$select public.coach_ask('oi')$$), 'rate_limited', 'so many in one minute');
select ok(t.try($$select public.coach_say(t.id('ana'), 'dor no peito')$$) like 'permission denied%', 'nobody writes around the function of the server');
select t.root();
select ok(app.coach_say(t.id('ana'), 'dor no peito') is not null, 'a danger still gets in');
insert into app.coach_usage (user_id, source, micros) values (t.id('ana'), 'model', 600000);
select t.login('bia');
select public.set_consent('health', '1', true);
select is(public.coach_ask('oi') ->> 'isOverBudget', 'false', 'what Ana spent is hers');
select t.root();
insert into app.coach_usage (user_id, source, micros) values (null, 'model', 20000000);
select t.login('bia');
select is(public.coach_ask('oi') ->> 'isOverBudget', 'true', 'the month of the app has an end');
select t.root();
select is(app.coach_say(t.id('caio'), 'desmaiei'), null, 'without consent nothing about health is kept');

-- Applying and undoing.
select t.root();
create temp table made as select t.say('ana', t.change(2, '{"sport": "cycling"}')) as id;
grant select on made to authenticated;
select t.login('bia');
select is(t.try(format('select public.coach_apply(%L)', (select id from made))), 'not_allowed', 'nobody applies the change of another');
select t.login('ana');
select is(t.status((select id from made)), 'pending', 'a new change waits');
select public.coach_apply((select id from made));
select is((select workout ->> 'sport' from public.plan_days where day = t.day(2)), 'cycling', 'the plan changed');
select is(t.status((select id from made)), 'applied', 'and says so');
select is(t.try(format('select public.coach_apply(%L)', (select id from made))), 'not_allowed', 'only once');
select public.coach_undo((select id from made));
select is((select has_workout from public.plan_days where day = t.day(2)), false, 'the plan is as it was');
select is(t.status((select id from made)), 'undone', 'the change can be applied again');
select public.coach_apply((select id from made));
select is(t.status((select id from made)), 'applied', 'and it was');
select is(t.try(format('select public.coach_undo(%L)', gen_random_uuid())), 'not_allowed', 'only the last one is undone');

-- A rest is a change too.
select t.root();
update made set id = t.say('ana', t.change(3, 'null'));
select t.login('ana');
select public.coach_apply((select id from made));
select is((select has_workout and workout is null and is_changed from public.plan_days where day = t.day(3)), true, 'a day of rest is written');
select ok((select m -> 'change' -> 'days' -> 0 ? 'after' from jsonb_array_elements(public.coach_messages()) m where m ->> 'id' = (select id::text from made)),
  'and the app receives the null');

-- The plan moved after the proposal.
select t.root();
update made set id = t.say('ana', t.change(5, '{"sport": "run"}'));
update public.coach_messages set changed_at = now() - interval '1 hour' where id = (select id from made);
insert into public.plan_days (user_id, day, locked) values (t.id('ana'), t.day(6), true);
select t.login('ana');
select is(t.status((select id from made)), 'expired', 'a day nearby changed: the rules were checked on another plan');
select is(t.try(format('select public.coach_apply(%L)', (select id from made))), 'not_allowed', 'so it is not applied');
select t.root();
update made set id = t.say('ana', t.change(-1, '{"sport": "run"}'));
select t.login('ana');
select is(t.status((select id from made)), 'expired', 'yesterday does not change');
select t.root();
update made set id = t.say('ana', t.change(6, '{"sport": "run"}'));
update public.coach_messages set changed_at = now() + interval '1 minute' where id = (select id from made);
select t.login('ana');
select is(t.try(format('select public.coach_apply(%L)', (select id from made))), 'not_allowed', 'nor a locked day');

-- What the plan was made from changed.
select t.root();
update made set id = t.say('ana', t.change(4, '{"sport": "run", "zone": 5}'));
update public.profiles set level = case level when 'beginner' then 'advanced' else 'beginner' end::public.level where id = t.id('ana');
select t.login('ana');
select is(t.status((select id from made)), 'expired', 'another level: the proposal is old');
select t.root();
update made set id = t.say('ana', t.change(0, '{"sport": "run", "zone": 5}'));
insert into health.health_days (user_id, day, source, recovery) values (t.id('ana'), t.day(0), 'oura', 20);
select t.login('ana');
select is(t.status((select id from made)), 'expired', 'the recovery of today came in low: nothing strong');

-- Undoing leaves alone what the person changed by hand afterwards.
select t.root();
update public.coach_changes set applied_at = applied_at - interval '1 hour';
update made set id = t.say('ana', t.change(8, '{"sport": "cycling"}'));
select t.login('ana');
select public.coach_apply((select id from made));
select t.root();
update public.plan_days set workout = '{"sport": "swim"}' where user_id = t.id('ana') and day = t.day(8);
select t.login('ana');
select public.coach_undo((select id from made));
select is((select workout ->> 'sport' from public.plan_days where day = t.day(8)), 'swim', 'the day changed by hand stays');

-- A race takes the goal along, and undoing brings the old one back.
select t.root();
update public.profiles set goal_kind = 'faster_stronger' where id = t.id('bia');
update made set id = t.say('bia', t.change(1, '{"sport": "run"}') || jsonb_build_object('goal', jsonb_build_object('kind', 'race', 'date', t.day(56) || 'T12:00:00.000Z')));
select t.login('bia');
select public.coach_apply((select id from made));
select t.root();
select is((select goal_kind::text || ' ' || app.local_day(goal_date) from public.profiles where id = t.id('bia')), 'race ' || t.day(56), 'the race is the goal');
select t.login('bia');
select public.coach_undo((select id from made));
select t.root();
select is((select goal_kind::text || coalesce(goal_date::text, '') from public.profiles where id = t.id('bia')), 'faster_stronger', 'the old goal came back');

-- Comparing.
select t.login('caio');
select is(t.try('select public.peers()'), 'not_allowed', 'comparing is for Pro');
select t.login('ana');
select is(public.peers(), null, 'a small group says nothing');
select t.root();
update public.profiles set created_at = now() - interval '90 days', city = (select city from public.profiles where id = t.id('ana')),
  level = (select level from public.profiles where id = t.id('ana')), sports = (select sports from public.profiles where id = t.id('ana')) where onboarded;
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('00000000-0000-4000-9000-' || lpad(n::text, 12, '0'))::uuid, 'p' || n || '@test.local',
  '{"name": "Pessoa Teste", "birth_date": "1990-01-01", "terms_version": "1"}', 'authenticated', 'authenticated' from generate_series(1, 25) n;
update public.profiles p set city = a.city, neighborhood = a.neighborhood, times = a.times, level = a.level, sports = a.sports, onboarded = true, created_at = now() - interval '90 days'
from public.profiles a where a.id = t.id('ana') and p.id::text like '00000000-0000-4000-9000-%';
select t.login('ana');
select is(public.peers(), null, 'nor one of people who show nothing');
select t.root();
insert into public.activities (id, user_id, sport, title, started_at, ended_at, duration_sec, distance_km, visibility)
select gen_random_uuid(), u.id, 'run', 'Corrida', now() - interval '2 days', now() - interval '47 hours', 3600, 10, 'public' from auth.users u where u.id::text like '00000000-0000-4000-9000-%';
insert into public.activities (id, user_id, sport, title, started_at, ended_at, duration_sec, distance_km, visibility)
select gen_random_uuid(), t.id('bia'), 'run', 'Secreta', now() - interval '5 days', now() - interval '118 hours', 7200, 499, 'private';
select t.login('ana');
select is(public.peers() ->> 'km', '10', 'a private workout is in no average');
select is(public.peers() ->> 'count', '25', 'nor who only has private ones');

-- The end.
select public.set_consent('health', '1', false);
select is(jsonb_array_length(public.coach_messages()), 0, 'taking the yes back erases the conversation');
select is(t.try($$select public.coach_ask('oi')$$), 'consent', 'and closes the coach');
select t.login('bia');
select public.coach_clear();
select is(jsonb_array_length(public.coach_messages()), 0, 'cleared');
select * from finish();
rollback;
