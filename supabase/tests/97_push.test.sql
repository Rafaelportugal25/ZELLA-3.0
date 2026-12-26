begin;
\ir helpers/world.psql
select * from no_plan();
create function t.try(query text) returns text language plpgsql as $$
begin execute query; return 'ok'; exception when others then return sqlerrm; end $$;
grant execute on all functions in schema t to authenticated;
create function t.token(who text, extra text default '') returns text language sql immutable as $$
  select 'ExponentPushToken[' || rpad(who || extra, 12, 'x') || ']' $$;
grant execute on function t.token(text, text) to authenticated;
insert into app.settings values ('push_always', 'true');
-- The tests run at any hour: the night does not hold them, except where it is what is tested.
create function t.now_all() returns void language sql as $$ update app.push_queue set send_at = now() - interval '1 second', claimed_at = null $$;

-- The hours.
select is(app.push_time('2026-12-26 23:30-03'), '2026-12-27 07:00-03'::timestamptz, 'late at night waits for the morning');
select is(app.push_time('2026-12-26 03:00-03'), '2026-12-26 07:00-03'::timestamptz, 'before dawn too');
select is(app.push_time('2026-12-26 07:00-03'), '2026-12-26 07:00-03'::timestamptz, 'from seven on it goes');
select is(app.push_time('2026-12-26 21:59-03'), '2026-12-26 21:59-03'::timestamptz, 'until ten too');

-- The phone.
select t.login('ana');
select is(t.try($$select public.register_push('abc', 'ios')$$), 'invalid', 'an address of another service is refused');
select is(t.try(format('select public.register_push(%L, %L)', t.token('ana'), 'web')), 'invalid', 'a browser is no phone');
select public.register_push(t.token('ana'), 'ios');
select ok(t.try('select * from app.push_queue') like 'permission denied%', 'nobody reads the queue');
select ok(t.try('select public.push_claim()') like 'permission denied%', 'nor takes from it');
select ok(t.try($$select public.push_done('[]', '[]', '[]', '{}')$$) like 'permission denied%', 'nor says what arrived');
select t.login('bia');
select public.forget_push(t.token('ana'), 'this');
select t.root();
select is((select count(*) from public.push_tokens), 1::bigint, 'nobody turns off the phone of another');

-- What goes out.
select is(app.push_claim(), '[]'::jsonb, 'nothing to say');
select app.notify(t.id('caio'), 'kudos', t.id('bia'), 'kudos:1', 'deu kudos no seu treino', null, '/post/1');
select is((select count(*) from app.push_queue), 0::bigint, 'without a phone nothing waits');
select app.notify(t.id('ana'), 'kudos', t.id('bia'), 'kudos:1', 'deu kudos no seu treino', 'deram kudos no seu treino', '/post/1');
select app.notify(t.id('ana'), 'kudos', t.id('caio'), 'kudos:1', 'deu kudos no seu treino', 'deram kudos no seu treino', '/post/1');
select t.now_all();
create temp table out as select app.push_claim() as p;
select is((select jsonb_array_length(p) from out), 1, 'two kudos ring once');
select is((select p -> 0 ->> 'body' from out), 'Caio Teste e mais 1 pessoa deram kudos no seu treino', 'and say who');
select is((select p -> 0 -> 'to' from out), jsonb_build_array(t.token('ana')), 'on the phone of Ana');
select is(app.push_claim(), '[]'::jsonb, 'nobody else sends the same one meanwhile');
select app.push_done((select p from out), '[]', jsonb_build_array(jsonb_build_object('id', 'tic', 'token', t.token('ana'))), '{}');
select is((select count(*) from app.push_queue), 0::bigint, 'sent, it leaves the queue');

-- Nothing private on a locked screen.
create function t.body(kind public.notification_kind, group_ text, text text) returns text language plpgsql as $$
begin
  perform app.notify(t.id('ana'), kind, null, group_, text, null, '/plan');
  perform t.now_all();
  return (select p ->> 'body' from jsonb_array_elements(app.push_claim()) p);
end $$;
select is(t.body('plan', 'p1', 'Recuperação em 20%: treino leve'), 'Você tem uma novidade no seu plano.', 'no health');
delete from app.push_queue;
select is(t.body('record', 'r1', '10 km em 42:10'), 'Você tem uma novidade nos seus recordes.', 'no numbers of the body');
delete from app.push_queue;
select is(t.body('event', 'order:1', 'O pagamento de X não passou'), 'Você tem uma novidade em uma inscrição.', 'no money');
delete from app.push_queue;
select is(t.body('moderation', 'm1', 'Seu post foi removido por assédio'), 'Você tem um aviso da equipe ZELLA.', 'no shame');
delete from app.push_queue;

-- What changed before it went out.
create function t.quiet() returns boolean language plpgsql as $$
declare result boolean;
begin perform t.now_all(); result := app.push_claim() = '[]'; delete from app.push_queue; return result; end $$;
select app.notify(t.id('ana'), 'event', t.id('bia'), 'e1', 'vai ao Desafio', null, '/event/1');
update public.notifications set read_at = now() where group_key = 'e1';
select ok(t.quiet(), 'read in the app: it does not ring');
select app.notify(t.id('ana'), 'event', t.id('bia'), 'e2', 'vai ao Desafio', null, '/event/1');
update public.user_prefs set silenced = '{event}' where user_id = t.id('ana');
select ok(t.quiet(), 'silenced after');
update public.user_prefs set silenced = '{}' where user_id = t.id('ana');
select app.notify(t.id('ana'), 'event', t.id('bia'), 'e3', 'vai ao Desafio', null, '/event/1');
insert into public.mutes (user_id, muted_id) values (t.id('ana'), t.id('bia'));
select ok(t.quiet(), 'muted after');
delete from public.mutes;
select app.notify(t.id('ana'), 'event', t.id('bia'), 'e4', 'vai ao Desafio', null, '/event/1');
delete from public.notifications where group_key = 'e4';
select is((select count(*) from app.push_queue), 0::bigint, 'erased, it leaves the queue');

-- Messages.
insert into public.threads (id, direct_key) values (t.x(900), 'k');
insert into public.thread_members (thread_id, user_id, state, last_read_at) values
  (t.x(900), t.id('ana'), 'active', now() - interval '1 hour'), (t.x(900), t.id('bia'), 'active', now());
insert into public.messages (thread_id, author_id, text) values (t.x(900), t.id('bia'), 'Meu segredo');
select t.now_all();
create temp table m as select app.push_claim() -> 0 as p;
select is((select p ->> 'body' from m), 'Bia Teste mandou uma mensagem', 'the text stays inside');
select is((select p ->> 'href' from m), '/messages/' || t.x(900), 'and opens the conversation');
update public.user_prefs set show_message_text = true where user_id = t.id('ana');
select t.now_all();
select is(app.push_claim() -> 0 ->> 'body', 'Bia Teste: Meu segredo', 'unless she asks for it');
update public.thread_members set last_read_at = clock_timestamp() + interval '1 second' where user_id = t.id('ana');
select ok(t.quiet(), 'read: it does not ring');
update public.thread_members set last_read_at = now() - interval '1 hour', state = 'pending' where user_id = t.id('ana');
insert into public.messages (thread_id, author_id, text) values (t.x(900), t.id('bia'), 'Oi');
select is((select count(*) from app.push_queue), 0::bigint, 'who was not accepted does not ring');
update public.thread_members set state = 'active' where user_id = t.id('ana');
insert into public.messages (thread_id, author_id, text) values (t.x(900), t.id('bia'), 'Oi');
insert into public.blocks (blocker_id, blocked_id) values (t.id('ana'), t.id('bia'));
select ok(t.quiet(), 'nor who was blocked');
delete from public.blocks;

-- A failure tries again, a newer notice stays, and a phone that is gone goes away.
insert into public.messages (thread_id, author_id, text) values (t.x(900), t.id('bia'), 'Oi');
select t.now_all();
update out set p = app.push_claim();
select app.push_done('[]', (select p from out), '[]', '{}');
select ok((select send_at > now() and claimed_at is null from app.push_queue), 'a failure waits for another try');
select t.now_all();
update out set p = app.push_claim();
insert into public.messages (thread_id, author_id, text) values (t.x(900), t.id('bia'), 'Outra');
select app.push_done((select p from out), '[]', '[]', '{}');
select is((select count(*) from app.push_queue), 1::bigint, 'the one that came meanwhile still goes');
update app.push_queue set attempts = 5;
select is(app.push_claim(), '[]'::jsonb, 'it does not insist forever');
select ok(prosrc like '%push_time(now()) <> now()%', 'what is late waits for the morning too') from pg_proc where oid = 'app.push_claim(int)'::regprocedure;
select is((select count(*) from app.push_queue), 0::bigint, 'and forgets it');
select is(app.push_receipts_due(), '[]'::jsonb, 'the receipt takes a while');
update app.push_receipts set created_at = now() - interval '20 minutes';
update public.push_tokens set updated_at = now() - interval '1 hour';
select is(app.push_receipts_due(), '["tic"]'::jsonb, 'and then is read');
select app.push_receipts_done('{tic}', '{tic}');
select is((select count(*) from public.push_tokens), 0::bigint, 'a phone without the app is forgotten');

-- Changing hands and leaving.
select t.login('ana');
select public.register_push(t.token('one'), 'ios');
select public.register_push(t.token('two'), 'android');
select t.login('bia');
select public.register_push(t.token('one'), 'ios');
select t.root();
select is((select user_id from public.push_tokens where token = t.token('one')), t.id('bia'), 'the phone is of who is in the app');
select t.login('ana');
select public.register_push(t.token('three'), 'ios');
select public.forget_push(t.token('three'), 'others');
select t.root();
select is((select string_agg(token, ',') from public.push_tokens where user_id = t.id('ana')), t.token('three'), 'the others leave');
select t.login('ana');
select public.forget_push(null, 'all');
select t.root();
select is((select count(*) from public.push_tokens where user_id = t.id('ana')), 0::bigint, 'all of them leave');
select is((select count(*) from public.push_tokens where user_id = t.id('bia')), 1::bigint, 'and only hers');
select * from finish();
rollback;
