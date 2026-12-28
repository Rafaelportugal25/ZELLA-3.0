-- The panel of the team: who enters, what each decision does, and how a person answers it.
begin;
\ir helpers/world.psql
select no_plan();
insert into app.staff values (t.id('edu'), 'moderator'), (t.id('ana'), 'admin');
select t.login('bia'); select public.publish_post(t.x(1), '{"type":"photo","sport":"run","text":"Ofensa"}');
select public.publish_post(t.x(2), '{"type":"photo","sport":"run","text":"Normal"}');
select t.login('caio'); select public.report('post', t.x(1), 'harassment', 'olha isso'); select public.report('post', t.x(2), 'minor_safety');

-- Who enters.
select t.login('caio', 'aal2');
select throws_ok('select public.moderation_queue()', 'P0001', 'not_allowed', 'nobody else, not even with a second factor');
select throws_ok($$select public.moderate('post', t.x(1), 'remove')$$, 'P0001', 'not_allowed', 'nor decides');
select throws_ok('select public.appeals()', 'P0001', 'not_allowed', 'nor reads appeals');
select throws_ok('select public.moderation_log()', 'P0001', 'not_allowed', 'nor the log');
select throws_ok($$select public.answer_appeal(t.x(1), true)$$, 'P0001', 'not_allowed', 'nor answers');
select throws_ok($$select public.save_news(t.x(9), '{}')$$, 'P0001', 'not_allowed', 'nor writes news');
select throws_ok($$select public.remove_news(t.x(9))$$, 'P0001', 'not_allowed', 'nor removes them');
select throws_ok($$insert into app.staff values (t.id('caio'), 'admin')$$, '42501', null, 'nor becomes one of the team');
select t.login('edu');
select throws_ok('select public.moderation_queue()', 'P0001', 'not_allowed', 'the team without the second factor does not either');
select t.login('visitor');
select throws_ok('select public.moderation_queue()', '42501', null, 'a visitor has no such function');

-- The queue.
select t.login('edu', 'aal2');
select is(jsonb_array_length(public.moderation_queue()), 2, 'two things wait');
select is(public.moderation_queue() -> 0 ->> 'id', t.x(2)::text, 'the dangerous one first');
select is(public.moderation_queue() -> 1 ->> 'text', 'Ofensa', 'with what it said');
select ok(public.moderation_queue()::text not like '%' || t.id('caio') || '%', 'and never who reported');

-- Dismiss brings it back.
select public.moderate('post', t.x(2), 'dismiss');
select t.login('ana'); select is((select count(*)::int from public.posts where id = t.x(2)), 1, 'dismissed: it is back');
-- Remove.
select t.login('edu', 'aal2'); select public.moderate('post', t.x(1), 'remove', 'Regra 3');
select is(jsonb_array_length(public.moderation_queue()), 0, 'nothing waits');
select t.login('ana'); select is((select count(*)::int from public.posts where id = t.x(1)), 0, 'removed for everybody');
select t.login('bia');
select is(public.my_decisions() -> 0 ->> 'note', 'Regra 3', 'the person reads the reason');
select ok(public.my_decisions()::text not like '%' || t.id('edu') || '%', 'but not who decided');
select is((select count(*)::int from public.notifications where kind = 'moderation'), 1, 'and gets one notice');
select t.login('caio'); select is(public.my_decisions(), '[]'::jsonb, 'nobody reads the decisions about another');

-- Appeal.
select throws_ok(format($$select public.appeal(%L, 'Foi sem querer')$$, (select id from public.moderation_actions where action = 'remove')), 'P0001', 'not_allowed', 'nor answers for another');
select t.login('bia');
select public.appeal((public.my_decisions() -> 0 ->> 'id')::uuid, 'Era uma piada');
select throws_ok($$select public.appeal((public.my_decisions() -> 0 ->> 'id')::uuid, 'De novo')$$, 'P0001', 'not_allowed', 'only once');
select t.login('edu', 'aal2');
select is(public.appeals() -> 0 ->> 'appeal', 'Era uma piada', 'the team reads it');
select public.answer_appeal((public.appeals() -> 0 ->> 'id')::uuid, true, 'Tem razão');
select t.login('ana'); select is((select count(*)::int from public.posts where id = t.x(1)), 1, 'accepted: it is back');
select t.login('bia'); select is(public.my_decisions() -> 0 ->> 'answer', 'Tem razão', 'with the answer');

-- Suspend and reinstate.
select t.login('edu', 'aal2');
select throws_ok($$select public.moderate('profile', t.id('ana'), 'suspend')$$, 'P0001', 'not_allowed', 'a moderator does not touch the team');
select throws_ok($$select public.moderate('profile', t.id('edu'), 'warn')$$, 'P0001', 'not_allowed', 'nor decides about themselves');
select throws_ok($$select public.moderate('profile', t.id('bia'), 'ban')$$, 'P0001', 'invalid', 'nor invents a decision');
select public.moderate('profile', t.id('bia'), 'suspend', 'Repetiu', 7);
select t.login('bia');
select throws_ok($$select public.publish_post(t.x(3), '{"type":"photo","sport":"run","text":"x"}')$$, 'P0001', 'not_allowed', 'suspended: writes nothing');
select lives_ok($$select public.appeal((select (d ->> 'id')::uuid from jsonb_array_elements(public.my_decisions()) d where d ->> 'action' = 'suspend'), 'Desculpa')$$, 'but may appeal');
select t.login('edu', 'aal2'); select public.moderate('profile', t.id('bia'), 'reinstate');
select t.login('bia'); select lives_ok($$select public.publish_post(t.x(3), '{"type":"photo","sport":"run","text":"x"}')$$, 'reinstated: writes again');

-- The trail.
select t.login('edu', 'aal2');
select is((select count(*)::int from jsonb_array_elements(public.moderation_log()) l where l ->> 'action' not like 'staff.%'), 5, 'every decision is in the log');
-- News.
select public.save_news(t.x(9), '{"section":"run","title":"Maratona do Rio abre","summary":"Inscrições abertas.","source":"Site oficial","url":"https://example.com/a","sport":"run"}');
select throws_ok($$select public.save_news(t.x(8), '{"section":"run","title":"Maratona do Rio abre","summary":"Inscrições.","source":"Site","url":"javascript:alert(1)","sport":"run"}')$$, '23514', null, 'only a real link');
select t.root(); select is((select count(*)::int from public.news where is_published), 1, 'the news is out');
select t.login('edu', 'aal2'); select public.remove_news(t.x(9));
select t.root(); select is((select count(*)::int from public.news where is_published), 0, 'and taken back');

-- The pictures of what was reported.
update public.posts set images = array['storage:posts/' || t.id('bia') || '/a.jpg'], visibility = 'private' where id = t.x(3);
insert into public.reports (reporter_id, target, target_id, subject_id, reason, snapshot)
  select t.id('caio'), 'post', id, author_id, 'nudity', app.snapshot('post', id) from public.posts where id = t.x(3);
select t.login('edu', 'aal2');
select ok(app.is_reported_file('posts', t.id('bia') || '/a-s.jpg'), 'the team sees a reported picture');
select ok(not app.is_reported_file('posts', t.id('bia') || '/b.jpg'), 'and no other');
select t.login('caio'); select ok(not app.is_reported_file('posts', t.id('bia') || '/a.jpg'), 'and nobody else does');
select * from finish();
rollback;
