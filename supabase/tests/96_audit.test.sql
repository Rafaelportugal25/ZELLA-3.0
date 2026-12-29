-- The attacks of the audit of the 14 usual ways in, each one as it worked before.
begin;
\ir helpers/world.psql
select no_plan();
create function t.workout(n int, how text, km numeric, secs int) returns void language sql as $$
  select public.publish_activity(t.x(n), jsonb_build_object('sport', 'run', 'title', 'Treino ' || n, 'startedAt', now() - interval '3 hours 17 minutes',
    'durationSec', secs, 'distanceKm', km, 'visibility', how)) $$;
create function t.record(who text, race text) returns jsonb language sql as $$
  select r from jsonb_array_elements(public.get_user(t.id(who)) -> 'records') r where r ->> 'label' = race $$;
create function t.order_(n int, who text, event int) returns void language sql as $$
  insert into public.event_orders (id, event_id, lot_id, user_id, price_cents, fee_cents, reserved_until, state, paid_at, stripe_charge_id, stripe_payment_intent_id, seller_account, event_name)
  select t.x(n), t.x(event), l.id, t.id(who), 5000, 500, now(), 'paid', now() - interval '10 days', 'ch_' || n, 'pi_' || n, 'acct_1', 'Prova'
  from public.event_lots l where l.event_id = t.x(event) limit 1 $$;
grant execute on all functions in schema t to authenticated, anon;

/* When a closed workout was. */
select t.login('ana');
select t.workout(1, 'private', 10, 3000); select t.workout(2, 'connections', 5, 1500);
select isnt(t.record('ana', '10 km'), null, 'she sees the record of her private workout');
select is((t.record('ana', '10 km') ->> 'date')::timestamptz, date_trunc('milliseconds', now() - interval '3 hours 17 minutes'), 'with the hour');
select t.login('caio');
select is(t.record('ana', '10 km'), null, 'nobody else hears of it');
select is((t.record('ana', '5 km') ->> 'date')::timestamptz at time zone 'America/Sao_Paulo',
  date_trunc('day', (now() - interval '3 hours 17 minutes') at time zone 'America/Sao_Paulo') + interval '12 hours', 'of the others, the day and not the hour');

/* A private one that is faster does not hide the open one. */
select t.login('ana'); select t.workout(5, 'public', 10, 3100);
select is(t.record('ana', '10 km') ->> 'value', '3000.00', 'she sees her best');
select t.login('caio'); select is((t.record('ana', '10 km') ->> 'value')::numeric, 3100::numeric, 'the others, the best that is open');
select t.login('ana'); delete from public.personal_records where user_id = auth.uid() and label = '10 km';
select t.login('caio'); select is(t.record('ana', '10 km'), null, 'and nothing of one that she erased');

/* What the team took away. */
select t.login('ana'); select t.workout(3, 'public', 3, 1200);
select t.root(); update public.posts set state = 'removed' where activity_id = t.x(3);
select t.login('ana');
select throws_ok($$select public.delete_post((select id from public.posts where activity_id = t.x(3)))$$, 'P0001', 'not_found', 'erasing the post does not bring the workout back');
select t.login('caio'); select throws_ok($$select public.get_activity(t.x(3))$$, 'P0001', 'not_found', 'and it stays away');
select t.login('ana'); select lives_ok($$select public.delete_activity(t.x(3))$$, 'the whole workout can go');

/* A section that was closed. */
select t.workout(4, 'public', 4, 1500);
select t.login('caio'); select public.send_message(t.x(50), public.thread_with(t.id('bia')), 'olha', jsonb_build_object('kind', 'activity', 'id', t.x(4)));
select t.login('ana');
insert into public.profile_visibility (user_id, section, visibility) values (t.id('ana'), 'activity', 'private')
on conflict (user_id, section) do update set visibility = 'private';
select t.login('caio');
select throws_ok($$select public.send_message(t.x(51), public.thread_with(t.id('bia')), 'olha', jsonb_build_object('kind', 'activity', 'id', t.x(4)))$$, 'P0001', 'not_found', 'nobody sends it on');
select ok(public.messages(public.thread_with(t.id('bia')))::text not like '%Treino 4%', 'and what was sent stops showing');

/* Money. */
select t.login('ana');
select public.create_community(t.x(100), '{"name":"Aberta","kind":"club","sports":["run"],"city":"rj","neighborhood":"Leblon","description":"Texto do clube","isPrivate":false}');
select public.create_event(t.x(n), jsonb_build_object('communityId', t.x(100), 'name', 'Prova ' || n, 'sport', 'run', 'venue', 'Orla', 'neighborhood', 'Leblon', 'description', 'Prova',
  'startsAt', now() + interval '1 hour', 'capacity', 10, 'price', 0)) from generate_series(201, 203) n;
select t.root();
update public.event_lots set price_cents = 5000;
select t.order_(301, 'bia', 201); select t.order_(302, 'caio', 201);
update public.event_orders set refund_wanted_at = now(), refund_reason = 'person' where id = t.x(301);
create table t.codes as select app.checkin_digits(t.x(201), floor(extract(epoch from clock_timestamp()) / 30)::bigint) as code;
grant select on t.codes to authenticated;
select t.login('bia');
select is(public.check_in(t.x(201), (select code from t.codes)) ->> 'error', 'requires_payment', 'who asked for the money back does not come in');
select t.login('caio');
select is(public.check_in(t.x(201), (select code from t.codes)) ->> 'isNew', 'true', 'who paid does');

select t.root();
select t.order_(303, 'bia', 202);
update public.events set starts_at = now() - interval '5 days', ends_at = now() - interval '4 days' where id = t.x(202);
select ok((select app.can_pay_out(o) from public.event_orders o where id = t.x(303)), 'three days after, the money leaves');
savepoint honest;
delete from auth.users where id = t.id('ana');
select ok((select app.can_pay_out(o) from public.event_orders o where id = t.x(303)), 'also when who sold erased the account');
rollback to honest;
update public.communities set state = 'removed' where id = t.x(100);
select ok((select app.can_pay_out(o) is not true from public.event_orders o where id = t.x(303)), 'of a community taken away, it waits');
savepoint taken;
insert into public.moderation_actions (target, target_id, action, created_at) values ('community', t.x(100), 'remove', now() - interval '29 days');
select app.refund_removed();
select is((select refund_wanted_at from public.event_orders where id = t.x(303)), null, 'while there is time to appeal');
update public.moderation_actions set created_at = now() - interval '31 days' where target_id = t.x(100);
select app.refund_removed();
select isnt((select refund_wanted_at from public.event_orders where id = t.x(303)), null, 'and then it goes back');
rollback to taken;
update public.communities set founder_id = t.id('edu') where id = t.x(100);
delete from auth.users where id = t.id('edu');
select ok((select app.can_pay_out(o) is not true and refund_wanted_at is not null from public.event_orders o where id = t.x(303)), 'also when who goes is who received the community');
rollback to taken;
delete from auth.users where id = t.id('ana');
select ok((select app.can_pay_out(o) is not true and refund_wanted_at is not null from public.event_orders o where id = t.x(303)), 'and goes back when the account goes');
rollback to honest;
update public.profiles set status = 'suspended' where id = t.id('ana');
select ok((select app.can_pay_out(o) is not true from public.event_orders o where id = t.x(303)), 'of somebody suspended, it waits');
savepoint alone;
delete from auth.users where id = t.id('ana');
select ok((select app.can_pay_out(o) is not true and refund_wanted_at is not null from public.event_orders o where id = t.x(303)), 'erasing the account gives it back to who paid');
rollback to alone;
insert into public.community_members (community_id, user_id, role, state) values (t.x(100), t.id('edu'), 'member', 'active') on conflict do nothing;
delete from auth.users where id = t.id('ana');
select ok((select app.can_pay_out(o) is not true and refund_wanted_at is not null from public.event_orders o where id = t.x(303)), 'also when somebody inherits the community');
rollback to alone;
update public.profiles set status = 'active' where id = t.id('ana');
update public.events set state = 'under_review' where id = t.x(202);
delete from auth.users where id = t.id('ana');
select ok((select app.can_pay_out(o) is not true and refund_wanted_at is not null from public.event_orders o where id = t.x(303)), 'and when the event was under review');
rollback to alone;
update public.profiles set status = 'active' where id = t.id('ana');

/* The free days. */
update app.settings set value = 'true' where key = 'pro_open';
select t.login('fefe'); select isnt(public.pro_offer() -> 'trialDays', '0'::jsonb, 'the first time has free days');
select t.root();
select app.save_entitlement(t.id('fefe'), 'stripe', 'sub_1', 'trialing', true, 'monthly', now() + interval '7 days', false, now());
select is((app.payer(t.id('fefe')) ->> 'hadPro')::boolean, true, 'used');
delete from auth.users where id = t.id('fefe');
insert into auth.users (id, email, raw_user_meta_data, aud, role) values (t.id('fefe'), 'FEFE@test.local', '{"name":"Fefe","birth_date":"1995-05-05","terms_version":"1"}', 'authenticated', 'authenticated');
select is((app.payer(t.id('fefe')) ->> 'hadPro')::boolean, true, 'erasing the account does not start again');
select ok((select string_agg(x::text, '') from app.trials x) not ilike '%fefe%', 'and the address is not kept');
select is(app.box_hash('Fe.Fe+7@gmail.com'), app.box_hash('fefe@googlemail.com'), 'one box, one trial');
select isnt(app.box_hash('fe.fe@test.local'), app.box_hash('fefe@test.local'), 'dots count outside Gmail');
select app.save_entitlement(t.id('fefe'), 'stripe', 'sub_2', 'canceled', false, 'monthly', now(), false, now());
update auth.users set email = 'outra@test.local' where id = t.id('fefe');
delete from auth.users where id = t.id('fefe');
insert into auth.users (id, email, raw_user_meta_data, aud, role) values (t.id('fefe'), 'outra@test.local', '{"name":"Fefe","birth_date":"1995-05-05","terms_version":"1"}', 'authenticated', 'authenticated');
select is((app.payer(t.id('fefe')) ->> 'hadPro')::boolean, true, 'nor changing the address first');
update app.trials set used_at = now() - interval '13 months'; select app.clean_up();
select is_empty('select 1 from app.trials', 'for a year');

/* A date that no screen can read. */
select t.login('ana');
select throws_ok(format($$select public.create_event(t.x(210), jsonb_build_object('communityId', t.x(100), 'name', 'Longe', 'sport', 'run', 'venue', 'Orla',
  'neighborhood', 'Leblon', 'description', 'x', 'startsAt', %L, 'capacity', 10, 'price', 0))$$, far), 'P0001', 'invalid', 'an event in ' || far)
from unnest('{10000-01-01T10:00:00Z,infinity,2090-01-01T10:00:00Z}'::text[]) far;
select throws_ok(format($$select public.create_challenge(t.x(211), jsonb_build_object('communityId', t.x(100), 'title', 'Longe', 'sport', 'run', 'unit', 'km',
  'goal', 10, 'startsAt', %L, 'endsAt', %L))$$, starts, ends), 'P0001', 'invalid', 'a challenge from ' || starts)
from (values ('9999-12-01', '10000-01-15'), ('infinity', 'infinity'), ('1900-01-01', '1900-02-01')) c (starts, ends);
select throws_ok(format($$update public.profiles set goal_date = %L where id = auth.uid()$$, far), '23514', null, 'a goal in ' || far)
from unnest('{10000-01-01,infinity,-infinity}'::text[]) far;
select throws_ok(format($$insert into public.resume_items (user_id, kind, title, starts_at) values (auth.uid(), 'race', 'x', %L)$$, far), '23514', null, 'a race in ' || far)
from unnest('{10000-01-01,infinity,-infinity}'::text[]) far;
select throws_ok($$insert into public.personal_records (user_id, sport, label, kind, value, date) values (auth.uid(), 'run', '1 km', 'time', 200, 'infinity')$$, '23514', null, 'a record without a day');

/* Names that pass for the team. */
select throws_ok(format($$update public.profiles set name = %L where id = auth.uid()$$, name), 'P0001', 'name_reserved', 'refused: ' || name)
from unnest('{𝐙𝐄𝐋𝐋𝐀,𝖹𝖤𝖫𝖫𝖠 Oficial,Ⓩⓔⓛⓛⓐ,ᏃᎬᏞᏞᎪ,ꓜꓰꓡꓡꓮ,Ⲍella,ᴢᴇʟʟᴀ,🅉🄴🄻🄻🄰,🅩🅔🅛🅛🅐,𝗦𝘂𝗽𝗼𝗿𝘁𝗲 Oficial,𝐀𝐝𝐦𝐢𝐧,Moderaçã0,Adm1n,Zell4,Equipe Oficial,Ze||a,Zeǀǀa Oficial,Zellla,Supor7e,Supporte Oficial,Staff,Conta Verificada}'::text[]) name;
select lives_ok(format($$update public.profiles set name = %L where id = auth.uid()$$, name), 'accepted: ' || name)
from unnest('{João D’Ávila Ñandú,Zélia Souza,Анна,山田花子,Giselle Admar,Ana 🏃‍♀️,Rozella Lima,Məmmədov Əli}'::text[]) name;

/* The team reads what was reported. */
update public.profiles set links = '{exemplo-ruim.com}' where id = auth.uid();
select t.login('bia'); select public.report('profile', t.id('ana'), 'spam'); select public.report('event', t.x(203), 'spam');
select t.root(); insert into app.staff (user_id, role) values (t.id('edu'), 'admin') on conflict do nothing;
select t.login('edu', 'aal2');
select ok(public.moderation_queue()::text like '%exemplo-ruim.com%', 'also the links');
select ok(public.moderation_queue()::text like '%Orla%', 'and the place');

/* Numbers that are not. */
select t.login('bia');
select throws_ok(format($$insert into public.personal_records (user_id, sport, label, kind, value, date) values (auth.uid(), 'run', '10 km', 'time', %L, now())$$, bad),
  '23514', null, 'a record of ' || bad) from unnest('{NaN,-1,0,1000001}'::text[]) bad;
select lives_ok($$insert into public.personal_records (user_id, sport, label, kind, value, date) values (auth.uid(), 'run', '10 km', 'time', 2700, now())$$, 'and a real one');

/* A community that was taken away. */
select t.login('edu'); select ok(public.events() ::text like '%Texto do clube%', 'its events are listed');
select t.root(); update public.communities set state = 'removed' where id = t.x(100);
update public.events set going_count = 6 where id = t.x(203);
select t.login('edu');
select ok(public.events()::text not like '%Texto do clube%', 'until the team takes it away');
select is(public.pulse() -> 'sellingOut', '[]'::jsonb, 'also from the ones that are filling');
select t.root(); select t.order_(304, 'caio', 203); insert into public.event_rsvps (event_id, user_id) values (t.x(203), t.id('caio')) on conflict do nothing;
select t.login('caio'); select ok(public.events(agenda => true)::text like '%Prova 203%', 'but who paid finds it');

/* Copying everybody. */
select t.root(); update public.profiles set onboarded = false where id = t.id('davi');
select t.login('davi'); select lives_ok($$select public.suggestions()$$, 'who is still in the onboarding meets people');
select t.login('visitor'); select throws_ok($$select public.suggestions()$$, '42501', null, 'a visitor does not');
select t.login('edu');
select lives_ok($$select public.suggestions() from generate_series(1, 400)$$, 'the first page comes back at each like');
select throws_ok($$select public.suggestions(after => '0_' || t.id('ana')) from generate_series(1, 61)$$, 'P0001', 'rate_limited', 'the list of people has an end');
select throws_ok($$select public.activities(t.id('bia')) from generate_series(1, 901)$$, 'P0001', 'rate_limited', 'so do the workouts of others');
select throws_ok($$select public.posts_by(t.id('bia')) from generate_series(1, 901)$$, 'P0001', 'rate_limited', 'and the posts');
select throws_ok($$select public.community_people(t.x(100)) from generate_series(1, 901)$$, 'P0001', 'rate_limited', 'nor who is in a community');
select lives_ok($$select public.activities() from generate_series(1, 901)$$, 'but not your own');
select t.login('bia');
insert into storage.objects (bucket_id, name, owner_id) values ('posts', t.id('bia') || '/' || t.x(70) || '.jpg', t.id('bia')::text);
select is((select count(*)::int from storage.objects where name like '%' || t.x(70) || '%'), 1, 'a photo is opened');
create function pg_temp.listed(op text) returns int language plpgsql as $$ begin
  perform set_config('storage.operation', op, true); return (select count(*) from storage.objects); end $$;
select is(pg_temp.listed(op), 0, 'and not listed by ' || op) from unnest('{storage.object.list,storage.object.list_v2,storage.s3.object.list}'::text[]) op;
select set_config('storage.operation', 'storage.object.sign', true);
select is((select count(*)::int from storage.objects where name like '%' || t.x(70) || '%'), 1, 'the link of one goes on');

select * from finish();
rollback;
