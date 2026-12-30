-- The record of who entered and what changed: complete, closed, and gone after six months.
begin;
\ir helpers/world.psql
select no_plan();
select t.root();
insert into app.staff values (t.id('edu'), 'admin');
delete from app.access_log;
-- The hourly watch may have run a moment ago and kept what it saw. Here it starts from nothing.
delete from app.settings where key = 'safety_print';
create function t.log(who text) returns text language sql as $$ select coalesce(string_agg(what || coalesce(' ' || host(ip), ''), ', ' order by id), '') from app.access_log where person = t.id(who) $$;

insert into auth.sessions (id, user_id, created_at, updated_at, ip) values (t.x(1), t.id('ana'), now(), now(), '203.0.113.7');
select is(t.log('ana'), 'entry 203.0.113.7', 'an entry, with the address');
update auth.sessions set refreshed_at = now() at time zone 'utc' where id = t.x(1);
select is(t.log('ana'), 'entry 203.0.113.7', 'renewing in the same day says nothing new');
update auth.sessions set refreshed_at = now() at time zone 'utc', ip = '203.0.113.8' where id = t.x(1);
update auth.sessions set refreshed_at = (now() + interval '1 day') at time zone 'utc' where id = t.x(1);
select is(t.log('ana'), 'entry 203.0.113.7, use 203.0.113.8, use 203.0.113.8', 'another address, and another day');

delete from app.access_log;
update auth.users set encrypted_password = extensions.crypt('senha-da-ana-1', extensions.gen_salt('bf', 4)) where id = t.id('ana');
insert into auth.mfa_factors (id, user_id, friendly_name, factor_type, status, secret, created_at, updated_at) values (t.x(2), t.id('ana'), 'app', 'totp', 'unverified', 'X', now(), now());
update auth.mfa_factors set status = 'verified' where id = t.x(2);
delete from auth.mfa_factors where id = t.x(2);
select t.login('ana');
select public.export_data('errada');
select ok(public.export_data('senha-da-ana-1') -> 'access_log' @> '[{"what":"export_refused"},{"what":"export"},{"what":"password"}]', 'the person gets her own record');
select ok(not public.export_data('senha-da-ana-1')::text like '%$2a$%', 'and no summary of the password');
select throws_ok('select 1 from app.access_log', '42501', null, 'nobody reads the table');
select throws_ok($$select app.log_access(auth.uid(), 'entry')$$, '42501', null, 'nor writes in it');
select t.root();
select is(t.log('ana'), 'password, factor_on, factor_off, export_refused, export, export', 'every change, in order');

insert into app.staff values (t.id('bia'), 'moderator');
select is(t.log('bia'), 'staff_on', 'who enters the team');
select isnt_empty($$select 1 from public.notifications where user_id = t.id('edu') and group_key like 'staff:%'$$, 'and who runs it is told');
select isnt_empty($$select 1 from public.audit_log where action = 'staff.on' and details ->> 'subject' = t.id('bia')::text$$, 'and it stays in the log of the team');

insert into app.access_log (person, what) select t.id('caio'), 'deleted' from generate_series(1, 20);
select app.warn_safety(); select app.warn_safety();
select is((select count(*)::int from public.notifications where user_id = t.id('edu') and group_key like 'safety:deleted:%'), 1, 'a wave of erased accounts is told once');
select is((select count(*)::int from public.notifications where group_key like 'safety:export:%'), 0, 'a normal hour is not');
insert into app.access_log (person, what, at) values (t.id('caio'), 'entry', now() - interval '6 months 1 day'), (t.id('davi'), 'entry', now() - interval '5 months 25 days');
select app.warn_safety();
select is(t.log('davi'), 'entry', 'kept for six months');
select ok(t.log('caio') not like '%entry%', 'and not more');

select is_empty($$select 1 from public.notifications where group_key like 'safety:rules:%'$$, 'the rules did not change: silence');
create policy "a door left open" on public.messages for select to authenticated using (true);
select app.warn_safety(); select app.warn_safety();
select is((select count(*)::int from public.notifications where user_id = t.id('edu') and group_key like 'safety:rules:%'), 1, 'a new rule in the database is told once');
grant select on public.messages to anon;
select app.warn_safety();
select is((select count(*)::int from public.notifications where user_id = t.id('edu') and group_key like 'safety:rules:%'), 2, 'and so is a permission');
insert into app.coach_usage (user_id, source, micros) values (t.id('ana'), 'ai', 16000000);
select app.warn_safety(); select app.warn_safety();
select is((select count(*)::int from public.notifications where user_id = t.id('edu') and group_key like 'safety:coach:%'), 1, 'the cost of the coach, once a month');

-- A made-up workout loses the points, and only the server annuls.
select t.login('davi');
select public.publish_activity(t.x(30), jsonb_build_object('sport', 'yoga', 'title', 'x', 'startedAt', now() - interval '3 hours', 'durationSec', 3600, 'visibility', 'public'));
select throws_ok($$select app.annul_workout(t.x(30))$$, '42501', null, 'nobody annuls from the app');
select t.root();
create temp table had on commit drop as select xp from public.profiles where id = t.id('davi');
select app.annul_workout(t.x(30));
select ok((select p.xp <= had.xp - 40 from public.profiles p, had where p.id = t.id('davi')), 'the points go');
select is((select count(*)::int from public.activities where id = t.x(30)) + (select count(*)::int from public.posts where activity_id = t.x(30) and author_id = t.id('davi')), 0, 'with the workout and the post');
select isnt_empty($$select 1 from public.audit_log where action = 'workout.annul' and details ->> 'seconds' = '3600'$$, 'and what it said stays in the log');

-- What the table of retention promises (security/lgpd/03-retencao.md).
insert into public.notifications (user_id, kind, text, href, group_key, created_at) values
  (t.id('ana'), 'moderation', 'velho', '/home', 'v', now() - interval '91 days'), (t.id('ana'), 'moderation', 'novo', '/home', 'n', now() - interval '89 days');
insert into public.rate_limits (user_id, action, window_start) values (t.id('ana'), 'velho', now() - interval '3 days');
insert into app.client_errors (day, build, platform, screen, message) values (app.local_day(now()) - 31, 'b', 'web', 's', 'velho');
select app.clean_up(); select app.warn_team();
select is((select array_agg(text) from public.notifications where user_id = t.id('ana') and text in ('velho', 'novo')), array['novo'], 'notices: 90 days');
select is((select count(*)::int from public.rate_limits where action = 'velho') + (select count(*)::int from app.client_errors where message = 'velho'), 0, 'counters and failures go too');
select t.login('ana');
select public.remember_search('busca ' || n) from generate_series(1, 12) n;
select ok((select count(*) from public.search_history) <= 8, 'only the last searches');
select t.root();

delete from auth.users where id = t.id('fefe');
select is(t.log('fefe'), 'deleted', 'the record outlives the account, without the name of anybody');
select * from finish();
rollback;
